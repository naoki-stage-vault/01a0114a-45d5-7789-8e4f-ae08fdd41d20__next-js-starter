"use client";

/** Options page: provider selection, per-provider API keys (encrypted with
 *  Web Crypto before storage), models, default mode, theme, locale, telemetry
 *  opt-in and editable excluded domains. */

import React, { useEffect, useState } from "react";
import type { Mode, ProviderId, PublicSettings } from "../../types";
import { DEFAULT_SETTINGS, MODES, PROVIDERS } from "../../types";
import { loadSettings, saveSettings, setApiKey, hasApiKey } from "../../lib/settings";
import { t, type Locale, detectLocale } from "../../lib/i18n";
import { Button } from "../../ui/components/ui";

const THEMES = ["light", "dark", "system"] as const;
const LOCALES: Locale[] = ["en", "es"];

export default function OptionsPage() {
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [locale, setLocale] = useState<Locale>("en");
  const [keysPresent, setKeysPresent] = useState<Record<ProviderId, boolean>>({
    openai: false,
    anthropic: false,
    ollama: true,
  });
  const [keysInput, setKeysInput] = useState<Record<ProviderId, string>>({
    openai: "",
    anthropic: "",
    ollama: "",
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [excludedText, setExcludedText] = useState("");

  useEffect(() => {
    setLocale(detectLocale());
    void (async () => {
      const s = await loadSettings();
      setSettings(s);
      setExcludedText(s.excludedDomains.join("\n"));
      const kp = { ...keysPresent };
      for (const p of PROVIDERS) {
        if (p !== "ollama") kp[p] = await hasApiKey(p);
      }
      setKeysPresent(kp);
      setLoaded(true);
    })();
  }, []);

  const patch = (p: Partial<PublicSettings>) => setSettings((s) => ({ ...s, ...p }));

  const setProviderCfg = (provider: ProviderId, field: "model" | "baseUrl", value: string) => {
    setSettings((s) => ({
      ...s,
      providers: {
        ...s.providers,
        [provider]: { ...s.providers[provider], [field]: value },
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus("idle");
    try {
      await saveSettings({
        provider: settings.provider,
        defaultMode: settings.defaultMode,
        theme: settings.theme,
        locale: settings.locale,
        telemetry: settings.telemetry,
        excludedDomains: excludedText
          .split("\n")
          .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, ""))
          .filter(Boolean),
        providers: settings.providers,
      });
      for (const p of PROVIDERS) {
        if (p === "ollama") continue;
        if (keysInput[p].trim()) {
          await setApiKey(p, keysInput[p]);
          setKeysPresent((k) => ({ ...k, [p]: true }));
        }
      }
      setStatus("saved");
    } catch {
      setStatus("error");
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) {
    return <div className="p-8 text-sm text-zinc-500">Loading…</div>;
  }

  const providerLabel = (p: ProviderId) => p.charAt(0).toUpperCase() + p.slice(1);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-xl font-semibold">{t(locale, "optionsTitle")}</h1>
      <p className="mt-1 text-xs text-zinc-500">{t(locale, "optionsKeyEncrypted")}</p>

      <section className="mt-6 flex flex-col gap-4">
        {/* Provider */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">{t(locale, "optionsProvider")}</label>
          <select
            value={settings.provider}
            onChange={(e) => patch({ provider: e.target.value as ProviderId })}
            className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          >
            {PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {providerLabel(p)}
              </option>
            ))}
          </select>
        </div>

        {/* Per-provider config */}
        {PROVIDERS.map((p) => {
          const cfg = settings.providers[p];
          return (
            <fieldset
              key={p}
              className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700"
            >
              <legend className="px-1 text-sm font-semibold">{providerLabel(p)}</legend>

              {p !== "ollama" ? (
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t(locale, "optionsApiKey")}
                  </label>
                  <input
                    type="password"
                    value={keysInput[p]}
                    onChange={(e) => setKeysInput((k) => ({ ...k, [p]: e.target.value }))}
                    placeholder={
                      keysPresent[p]
                        ? t(locale, "optionsApiKeySet")
                        : t(locale, "optionsApiKeyPlaceholder")
                    }
                    className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
                  />
                  <span className="text-[11px] text-zinc-500">
                    {keysPresent[p] ? t(locale, "optionsApiKeySet") : t(locale, "optionsApiKeyNone")}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Ollama runs locally — no API key required.
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t(locale, "optionsModel")}
                  </label>
                  <input
                    value={cfg.model}
                    onChange={(e) => setProviderCfg(p, "model", e.target.value)}
                    className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t(locale, "optionsBaseUrl")}
                  </label>
                  <input
                    value={cfg.baseUrl ?? ""}
                    onChange={(e) => setProviderCfg(p, "baseUrl", e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
                  />
                </div>
              </div>
            </fieldset>
          );
        })}

        {/* Defaults */}
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">{t(locale, "optionsDefaultMode")}</label>
            <select
              value={settings.defaultMode}
              onChange={(e) => patch({ defaultMode: e.target.value as Mode })}
              className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">{t(locale, "optionsTheme")}</label>
            <select
              value={settings.theme}
              onChange={(e) => patch({ theme: e.target.value as (typeof THEMES)[number] })}
              className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
            >
              {THEMES.map((th) => (
                <option key={th} value={th}>
                  {t(locale, ("optionsTheme" + th[0].toUpperCase() + th.slice(1)) as never)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Locale */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">{t(locale, "optionsLocale")}</label>
          <select
            value={settings.locale}
            onChange={(e) => patch({ locale: e.target.value as Locale })}
            className="rounded-md border border-zinc-300 bg-white p-2 text-sm dark:border-zinc-600 dark:bg-zinc-800"
          >
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {/* Telemetry */}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={settings.telemetry}
            onChange={(e) => patch({ telemetry: e.target.checked })}
            className="mt-0.5"
          />
          <span>
            {t(locale, "optionsTelemetry")}
            <span className="block text-[11px] text-zinc-500">
              {t(locale, "optionsTelemetryHint")}
            </span>
          </span>
        </label>

        {/* Excluded domains */}
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">{t(locale, "optionsExcluded")}</label>
          <textarea
            value={excludedText}
            onChange={(e) => setExcludedText(e.target.value)}
            rows={6}
            placeholder={"gmail.com\nchase.com"}
            className="rounded-md border border-zinc-300 bg-white p-2 font-mono text-xs dark:border-zinc-600 dark:bg-zinc-800"
          />
          <span className="text-[11px] text-zinc-500">{t(locale, "optionsExcludedHint")}</span>
        </div>
      </section>

      <div className="mt-6 flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving}>
          {t(locale, "optionsSave")}
        </Button>
        {status === "saved" ? (
          <span className="text-sm text-green-600">{t(locale, "optionsSaved")}</span>
        ) : status === "error" ? (
          <span className="text-sm text-red-600">{t(locale, "optionsSaveFailed")}</span>
        ) : null}
      </div>
    </main>
  );
}
