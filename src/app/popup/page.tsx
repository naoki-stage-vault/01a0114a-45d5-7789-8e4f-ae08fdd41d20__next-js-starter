"use client";

/** Extension popup: current-site state + toggle, quick refine, recent
 *  history (IndexedDB), links to options and the privacy policy. */

import React, { useEffect, useState } from "react";
import type { TabInfo } from "../../types";
import { MODES, MODE_LABELS } from "../../types";
import { detectLocale, t, type Locale } from "../../lib/i18n";
import { getAllHistory, type HistoryEntry } from "../../lib/history";
import { Button } from "../../ui/components/ui";

const PRIVACY_URL = "https://redefined-app.github.io/REdefined/privacy";

export default function PopupPage() {
  const [locale, setLocale] = useState<Locale>("en");
  const [tab, setTab] = useState<TabInfo | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [refining, setRefining] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setLocale(detectLocale());
    void chrome.runtime.sendMessage({ type: "GET_CURRENT_TAB" }, (info: TabInfo) => {
      setTab(info);
    });
    void getAllHistory(10)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, []);

  const toggleExcluded = () => {
    if (!tab) return;
    const next = !tab.excluded;
    chrome.runtime.sendMessage({ type: "TOGGLE_CURRENT_SITE", excluded: next }, (resp) => {
      if (resp?.ok) setTab((t) => (t ? { ...t, excluded: next } : t));
    });
  };

  const quickRefine = (mode: (typeof MODES)[number]) => {
    setRefining(true);
    setMessage(null);
    chrome.runtime.sendMessage({ type: "REFINE_TAB", mode }, (resp) => {
      setRefining(false);
      if (!resp?.ok) setMessage(t(locale, "errUnknown"));
      window.close();
    });
  };

  return (
    <div className="flex w-80 flex-col gap-3 p-4 text-sm">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold">REdefined</h1>
        <div className="flex gap-2">
          <a
            href="options.html"
            className="rounded px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t(locale, "popupOpenOptions")}
          </a>
          <a
            href={PRIVACY_URL}
            target="_blank"
            rel="noreferrer"
            className="rounded px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {t(locale, "popupPrivacy")}
          </a>
        </div>
      </div>

      {tab ? (
        <div className="flex items-center justify-between rounded-md border border-zinc-200 p-2 dark:border-zinc-700">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium">{tab.hostname || "—"}</div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {tab.excluded ? t(locale, "popupDisableSite") : t(locale, "popupEnableSite")}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleExcluded}
            aria-pressed={tab.excluded}
            className={`rounded-md px-2 py-1 text-xs font-medium ${
              tab.excluded
                ? "bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100"
                : "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            }`}
          >
            {tab.excluded ? "Enable" : "Disable"}
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {t(locale, "popupQuickRefine")}
        </div>
        <div className="grid grid-cols-2 gap-1">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              disabled={refining}
              onClick={() => quickRefine(m)}
              className="rounded-md border border-zinc-200 px-2 py-1.5 text-left text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {message ? <p className="text-xs text-red-600">{message}</p> : null}

      <div className="flex flex-col gap-1">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {t(locale, "popupRecent")}
        </div>
        {history.length === 0 ? (
          <p className="text-xs text-zinc-500">{t(locale, "popupEmptyHistory")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {history.slice(0, 5).map((h) => (
              <li key={h.id} className="truncate text-xs text-zinc-700 dark:text-zinc-300">
                <span className="mr-1 rounded bg-zinc-100 px-1 py-0.5 text-[10px] uppercase text-zinc-500 dark:bg-zinc-800">
                  {h.mode}
                </span>
                {h.refined.slice(0, 60)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button
        variant="ghost"
        className="text-xs"
        onClick={() => chrome.runtime.openOptionsPage()}
      >
        {t(locale, "popupOpenOptions")}
      </Button>
    </div>
  );
}
