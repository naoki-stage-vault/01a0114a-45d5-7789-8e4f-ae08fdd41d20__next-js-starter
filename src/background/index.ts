/** REdefined MV3 service worker.
 *
 *  Responsibilities:
 *  - Creates the context menu (selection) with the five refinement modes.
 *  - Handles the keyboard command ("refine-selection").
 *  - Injects the content script on demand (activeTab) and triggers refinement.
 *  - Streams LLM responses to the content script over a runtime port.
 *  - Answers popup queries (current tab state, toggle excluded).
 */

import type { Mode, ProviderId, RuntimeMessage, TabInfo } from "../types";
import { MODES } from "../types";
import { loadSettings, isExcludedHostname, hostnameOf, saveSettings } from "../lib/settings";
import { refineWithRetry } from "../lib/providers";
import { RefineErrorImpl } from "../lib/errors";
import { trackEvent } from "../lib/telemetry";
import { addHistoryEntry, newHistoryEntry } from "../lib/history";

const CONTENT_SCRIPT = "content.js";
const ROOT_MENU_ID = "redefined-root";

function modeFromMenuId(id: string | number | undefined): Mode | null {
  if (typeof id !== "string") return null;
  const prefix = "redefined-mode-";
  if (!id.startsWith(prefix)) return null;
  const mode = id.slice(prefix.length) as Mode;
  return MODES.includes(mode) ? mode : null;
}

async function getSettings() {
  return loadSettings();
}

// ---------------------------------------------------------------------------
// Context menus
// ---------------------------------------------------------------------------

function createMenus(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: ROOT_MENU_ID,
      title: "REdefined",
      contexts: ["selection"],
    });
    for (const mode of MODES) {
      chrome.contextMenus.create({
        id: `redefined-mode-${mode}`,
        parentId: ROOT_MENU_ID,
        title: chrome.i18n.getMessage(`menuMode_${mode}`) || mode,
        contexts: ["selection"],
      });
    }
    chrome.contextMenus.create({
      id: "redefined-options",
      parentId: ROOT_MENU_ID,
      title: chrome.i18n.getMessage("menuOptions") || "Options…",
      contexts: ["selection"],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  createMenus();
});

chrome.runtime.onStartup.addListener(() => {
  createMenus();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "redefined-options") {
    chrome.runtime.openOptionsPage();
    return;
  }
  const mode = modeFromMenuId(info.menuItemId);
  if (!mode || !tab?.id) return;
  void triggerRefine(tab.id, mode);
});

// ---------------------------------------------------------------------------
// Keyboard command
// ---------------------------------------------------------------------------

chrome.commands.onCommand.addListener((command) => {
  if (command !== "refine-selection") return;
  void (async () => {
    const settings = await getSettings();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id != null) await triggerRefine(tab.id, settings.defaultMode);
  })();
});

// ---------------------------------------------------------------------------
// Trigger refinement: check exclusions, inject content script, send REFINE.
// ---------------------------------------------------------------------------

async function triggerRefine(tabId: number, mode: Mode): Promise<void> {
  try {
    const settings = await getSettings();
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    const url = tab?.url ?? "";
    const hostname = hostnameOf(url);
    if (hostname && isExcludedHostname(hostname, settings)) {
      return; // silently stay off on excluded domains (banks, webmail…)
    }

    await chrome.scripting.executeScript({
      target: { tabId },
      files: [CONTENT_SCRIPT],
    });

    await chrome.tabs.sendMessage(tabId, { type: "REFINE", mode } satisfies RuntimeMessage);
  } catch {
    // Restricted pages (chrome://, Web Store) or tab closed: nothing to do.
  }
}

// ---------------------------------------------------------------------------
// Popup / content messaging
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type === "GET_CURRENT_TAB") {
    void (async () => {
      try {
        const settings = await getSettings();
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const url = tab?.url ?? "";
        const hostname = hostnameOf(url);
        const info: TabInfo = {
          id: tab?.id,
          url,
          title: tab?.title,
          hostname,
          excluded: isExcludedHostname(hostname, settings),
        };
        sendResponse(info);
      } catch {
        sendResponse({ hostname: "", excluded: false } satisfies TabInfo);
      }
    })();
    return true; // async response
  }

  if (message.type === "TOGGLE_CURRENT_SITE") {
    void (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const hostname = hostnameOf(tab?.url ?? "");
        const settings = await getSettings();
        const domains = new Set(settings.excludedDomains.map((d) => d.toLowerCase()));
        if (message.excluded) domains.add(hostname);
        else domains.delete(hostname);
        await saveSettings({ excludedDomains: [...domains].filter(Boolean) });
        sendResponse({ ok: true });
      } catch (error) {
        sendResponse({ ok: false, error: String(error) });
      }
    })();
    return true;
  }

  if (message.type === "REFINE_TAB") {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.id != null) {
        await triggerRefine(tab.id, message.mode);
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false });
      }
    })();
    return true;
  }

  return false;
});

// ---------------------------------------------------------------------------
// Streaming port: content script connects, service worker streams events.
// ---------------------------------------------------------------------------

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "redefined-stream") return;

  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());

  port.onMessage.addListener((msg: { type?: string; mode?: Mode; text?: string }) => {
    if (msg.type !== "start" || !msg.mode || typeof msg.text !== "string") return;
    const mode = msg.mode;
    const text = msg.text;

    void (async () => {
      const settings = await getSettings();
      const provider: ProviderId = settings.provider;
      let refined = "";
      try {
        refined = await refineWithRetry({
          provider,
          settings,
          mode,
          text,
          signal: controller.signal,
          onEvent: (event) => {
            if (event.type === "done") refined = event.fullText;
            try {
              port.postMessage(event);
            } catch {
              controller.abort();
            }
          },
        });
        // Persist history (original + refined) once the stream completes.
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          const entry = newHistoryEntry({
            mode,
            provider,
            original: text,
            refined,
            url: tab?.url ?? "",
            title: tab?.title ?? "",
          });
          await addHistoryEntry(entry);
          void trackEvent({ type: "refine_done", mode, provider });
        } catch {
          // History is best-effort.
        }
      } catch (error) {
        const code = error instanceof RefineErrorImpl ? error.code : "UNKNOWN";
        const message = error instanceof Error ? error.message : String(error);
        try {
          port.postMessage({ type: "error", code, message, retryable: false });
        } catch {
          // port closed
        }
      }
    })();
  });
});
