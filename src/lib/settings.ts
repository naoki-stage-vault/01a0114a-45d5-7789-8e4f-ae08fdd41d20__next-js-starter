/** Settings + API-key vault persisted in chrome.storage.local.
 *
 *  - Non-secret settings are stored as plain JSON under "settings".
 *  - API keys are encrypted (AES-GCM) and stored under "vault" keyed by
 *    provider. The vault secret lives in storage.local too, never in sync.
 *  - Nothing here ever touches chrome.storage.sync.
 */

import {
  DEFAULT_SETTINGS,
  type ProviderId,
  type PublicSettings,
} from "../types";
import {
  decryptSecret,
  encryptSecret,
  generateVaultSecret,
  type EncryptedPayload,
} from "./crypto";

const SETTINGS_KEY = "settings";
const VAULT_KEY = "vault";
const VAULT_SECRET_KEY = "vaultSecret";

export type SettingsPatch = Partial<PublicSettings>;

export function isChromeRuntimeAvailable(): boolean {
  return typeof chrome !== "undefined" && !!chrome.storage?.local;
}

export async function loadSettings(): Promise<PublicSettings> {
  if (!isChromeRuntimeAvailable()) return structuredClone(DEFAULT_SETTINGS);
  const { [SETTINGS_KEY]: raw } = await chrome.storage.local.get(SETTINGS_KEY);
  if (!raw) return structuredClone(DEFAULT_SETTINGS);
  return { ...structuredClone(DEFAULT_SETTINGS), ...raw, providers: { ...raw.providers } };
}

export async function saveSettings(patch: SettingsPatch): Promise<void> {
  const current = await loadSettings();
  const next: PublicSettings = {
    ...current,
    ...patch,
    providers: { ...current.providers, ...(patch.providers ?? {}) },
  };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function isExcludedHostname(hostname: string, settings: PublicSettings): boolean {
  const h = hostname.toLowerCase();
  return settings.excludedDomains.some((d) => {
    const domain = d.trim().toLowerCase().replace(/^\./, "");
    if (!domain) return false;
    return h === domain || h.endsWith("." + domain);
  });
}

// ---------------------------------------------------------------------------
// Vault (encrypted API keys)
// ---------------------------------------------------------------------------

interface VaultShape {
  keys: Partial<Record<ProviderId, EncryptedPayload>>;
}

async function getVaultSecret(): Promise<string> {
  const { [VAULT_SECRET_KEY]: secret } = await chrome.storage.local.get(VAULT_SECRET_KEY);
  if (typeof secret === "string" && secret.length >= 32) return secret;
  const fresh = generateVaultSecret();
  await chrome.storage.local.set({ [VAULT_SECRET_KEY]: fresh });
  return fresh;
}

async function getVault(): Promise<VaultShape> {
  const { [VAULT_KEY]: vault } = await chrome.storage.local.get(VAULT_KEY);
  return (vault as VaultShape) ?? { keys: {} };
}

async function setVault(vault: VaultShape): Promise<void> {
  await chrome.storage.local.set({ [VAULT_KEY]: vault });
}

/** Encrypt and store a provider API key. Empty string removes it. */
export async function setApiKey(provider: ProviderId, apiKey: string): Promise<void> {
  const secret = await getVaultSecret();
  const vault = await getVault();
  if (!apiKey.trim()) {
    delete vault.keys[provider];
  } else {
    vault.keys[provider] = await encryptSecret(apiKey.trim(), secret);
  }
  await setVault(vault);
}

export async function hasApiKey(provider: ProviderId): Promise<boolean> {
  const vault = await getVault();
  return !!vault.keys[provider];
}

export async function getApiKey(provider: ProviderId): Promise<string | null> {
  const vault = await getVault();
  const payload = vault.keys[provider];
  if (!payload) return null;
  const secret = await getVaultSecret();
  try {
    return await decryptSecret(payload, secret);
  } catch {
    return null;
  }
}
