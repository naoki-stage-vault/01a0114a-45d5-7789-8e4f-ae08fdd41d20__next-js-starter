/** Content script entry: listens for REFINE messages from the service worker,
 *  captures the selection, and mounts the overlay inside a Shadow DOM with
 *  Tailwind styles injected via adoptedStyleSheets. */

import { createRoot } from "react-dom/client";
import type { Mode, RuntimeMessage } from "../types";
import { detectLocale } from "../lib/i18n";
import { Overlay } from "./overlay";
import { hookSpa } from "./spa";

const HOST_ID = "redefined-overlay-host";
const STYLE_ID = "redefined-styles";
const HOST_TAG = "redefined-host";

let overlayHost: HTMLElement | null = null;
let unmount: (() => void) | null = null;
let spaCleanup: (() => void) | null = null;

function ensureStyleElement(): HTMLStyleElement | null {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    // Injected as text content; Tailwind compiles these rules at build time.
    document.documentElement.appendChild(style);
  }
  return style;
}

function ensureHost(): HTMLElement | null {
  if (!document.documentElement) return null;
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement(HOST_TAG);
    host.id = HOST_ID;
    document.documentElement.appendChild(host);
  }
  return host;
}

function mountOverlay(mode: Mode, locale: ReturnType<typeof detectLocale>): void {
  const host = ensureHost();
  const style = ensureStyleElement();
  if (!host || !style) return;

  // Fresh shadow root each time so re-mounts are clean.
  if (overlayHost && host.shadowRoot) {
    unmount?.();
    host.shadowRoot.replaceChildren();
  }
  overlayHost = host;
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [style.sheet as CSSStyleSheet];

  const root = createRoot(shadow);
  unmount = () => root.unmount();

  const close = () => {
    unmount?.();
    unmount = null;
    if (host.shadowRoot) host.shadowRoot.replaceChildren();
  };

  root.render(
    <Overlay mode={mode} locale={locale} onClose={close} />,
  );
}

/** Re-hook after SPA navigations: the service worker re-injects on demand, so
 *  the main job here is re-registering the message listener is not needed —
 *  content scripts persist per-frame. We keep the listener stable and use
 *  hookSpa to refresh any per-navigation state. */
function init() {
  // The runtime listener is registered once at module scope; nothing per-route
  // to refresh yet — future per-route state hooks go here.
  void undefined;
}

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type !== "REFINE") return false;
  void (async () => {
    if (spaCleanup) {
      spaCleanup();
      spaCleanup = null;
    }
    spaCleanup = hookSpa(init);
    mountOverlay(message.mode, detectLocale());
    sendResponse({ ok: true });
  })();
  return true; // async response
});

// Register the SPA hook once on load.
spaCleanup = hookSpa(init);
