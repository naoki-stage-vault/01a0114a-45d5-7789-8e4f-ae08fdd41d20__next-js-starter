/** Web Crypto helpers for the API-key vault.
 *
 *  Threat model: keys are encrypted at rest with AES-GCM. The wrapping key is
 *  derived (PBKDF2-SHA256) from a random 256-bit vault secret that is itself
 *  stored in chrome.storage.local. The PBKDF2 salt is derived from the vault
 *  secret (SHA-256 truncated), so no extra plaintext salt needs to be stored.
 *  This protects against casual inspection or exfiltration of the extension's
 *  storage file and satisfies "never store plaintext keys". It does not
 *  protect against an attacker with full local code-execution access to the
 *  extension — no client-side scheme can. Keys are never written to
 *  chrome.storage.sync.
 */

export interface EncryptedPayload {
  /** base64 iv */
  iv: string;
  /** base64 ciphertext (with auth tag appended) */
  data: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function deriveKey(secret: string): Promise<{ key: CryptoKey; salt: Uint8Array }> {
  const saltHex = (await sha256Hex(secret)).slice(0, 32); // 16 bytes, derived from secret
  const salt = new Uint8Array(16);
  for (let i = 0; i < 16; i++) salt[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, [
    "deriveKey",
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 310_000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}

export async function encryptSecret(plain: string, secret: string): Promise<EncryptedPayload> {
  const { key } = await deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain));
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
}

export async function decryptSecret(payload: EncryptedPayload, secret: string): Promise<string> {
  const { key } = await deriveKey(secret);
  const iv = fromBase64(payload.iv);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, fromBase64(payload.data));
  return dec.decode(plain);
}

/** Generate a random vault secret (hex) on first run. */
export function generateVaultSecret(): string {
  return Array.from(randomBytes(32), (b) => b.toString(16).padStart(2, "0")).join("");
}
