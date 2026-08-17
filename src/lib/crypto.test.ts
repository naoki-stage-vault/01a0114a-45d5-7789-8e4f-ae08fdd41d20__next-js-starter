import { describe, expect, it } from "vitest";
import { encryptSecret, decryptSecret, generateVaultSecret } from "./crypto";

describe("crypto vault", () => {
  it("round-trips a secret", async () => {
    const secret = generateVaultSecret();
    const payload = await encryptSecret("sk-abcdef123456", secret);
    const plain = await decryptSecret(payload, secret);
    expect(plain).toBe("sk-abcdef123456");
  });

  it("produces ciphertext that does not contain the plaintext", async () => {
    const secret = generateVaultSecret();
    const payload = await encryptSecret("sk-super-secret-value", secret);
    expect(payload.data).not.toContain("sk-super-secret-value");
    expect(payload.iv.length).toBeGreaterThan(0);
  });

  it("fails to decrypt with the wrong secret", async () => {
    const payload = await encryptSecret("sk-abc", generateVaultSecret());
    await expect(decryptSecret(payload, generateVaultSecret())).rejects.toThrow();
  });

  it("generates distinct vault secrets", () => {
    expect(generateVaultSecret()).not.toBe(generateVaultSecret());
    expect(generateVaultSecret().length).toBe(64);
  });
});
