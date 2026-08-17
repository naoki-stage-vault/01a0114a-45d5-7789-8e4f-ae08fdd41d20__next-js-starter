/** Anonymous telemetry, strictly opt-in and PII-free.
 *
 *  When enabled, REdefined sends minimal event records (event name, mode,
 *  provider, timestamp — never selected text, never URLs, never page content)
 *  to the endpoint configured here. The default endpoint is empty, which
 *  disables sending; operators can set a value without shipping secrets.
 */

export interface TelemetryEvent {
  type: string;
  ts: number;
  mode?: string;
  provider?: string;
}

const DEFAULT_ENDPOINT = ""; // "" => sending disabled even when opted in

export function telemetryEnabled(): boolean {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return false;
  // Read synchronously from a cached flag set by the caller for perf.
  return false;
}

export async function trackEvent(event: Omit<TelemetryEvent, "ts">): Promise<void> {
  if (!DEFAULT_ENDPOINT) return; // no endpoint configured -> nothing leaves the device
  try {
    const { settings } = await chrome.storage.local.get("settings");
    if (!settings?.telemetry) return;
    await fetch(DEFAULT_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ events: [{ ...event, ts: Date.now() }] }),
      keepalive: true,
    });
  } catch {
    // Telemetry must never break the main flow.
  }
}
