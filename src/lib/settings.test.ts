import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, hostnameOf, isExcludedHostname } from "./settings";

describe("hostnameOf", () => {
  it("extracts hostname from URLs", () => {
    expect(hostnameOf("https://example.com/path?q=1")).toBe("example.com");
    expect(hostnameOf("http://localhost:11434/x")).toBe("localhost");
    expect(hostnameOf("not a url")).toBe("");
  });
});

describe("isExcludedHostname", () => {
  it("matches exact hostnames and subdomains", () => {
    const s = { ...DEFAULT_SETTINGS, excludedDomains: ["gmail.com", "chase.com"] };
    expect(isExcludedHostname("gmail.com", s)).toBe(true);
    expect(isExcludedHostname("mail.gmail.com", s)).toBe(true);
    expect(isExcludedHostname("chase.com", s)).toBe(true);
    expect(isExcludedHostname("example.com", s)).toBe(false);
  });

  it("ignores leading dots and whitespace", () => {
    const s = { ...DEFAULT_SETTINGS, excludedDomains: [" .bank.com "] };
    expect(isExcludedHostname("bank.com", s)).toBe(true);
    expect(isExcludedHostname("secure.bank.com", s)).toBe(true);
  });

  it("never matches a bare suffix of another domain", () => {
    const s = { ...DEFAULT_SETTINGS, excludedDomains: ["com"] };
    expect(isExcludedHostname("example.com", s)).toBe(true);
    expect(isExcludedHostname("example.org", s)).toBe(false);
  });
});
