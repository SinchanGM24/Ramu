import { describe, expect, it } from "vitest";
import { authenticatorProvisioningUri, encodeBase32, matchTotp, totpAt } from "../src/platform/totp";

describe("platform authenticator TOTP", () => {
  const secret = Buffer.from("12345678901234567890", "ascii");

  it("matches RFC 6238 SHA-1 vectors truncated to six digits", () => {
    expect(totpAt(secret, Math.floor(59 / 30))).toBe("287082");
    expect(totpAt(secret, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totpAt(secret, Math.floor(1234567890 / 30))).toBe("005924");
  });

  it("accepts the current or preceding step and rejects invalid and future codes", () => {
    const now = 120_000;
    expect(matchTotp(secret, totpAt(secret, 4), now)).toBe(4);
    expect(matchTotp(secret, totpAt(secret, 3), now)).toBe(3);
    expect(matchTotp(secret, totpAt(secret, 5), now)).toBeNull();
    expect(matchTotp(secret, "12x456", now)).toBeNull();
  });

  it("encodes the standard base32 vectors without padding", () => {
    expect(encodeBase32(Buffer.from("foobar"))).toBe("MZXW6YTBOI");
    expect(encodeBase32(secret)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  });

  it("produces a local provisioning URI with the correct issuer and parameters", () => {
    const uri = new URL(authenticatorProvisioningUri(secret, "admin@example.test"));
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.hostname).toBe("totp");
    expect(decodeURIComponent(uri.pathname)).toBe("/RAMU:admin@example.test");
    expect(uri.searchParams.get("secret")).toBe(encodeBase32(secret));
    expect(uri.searchParams.get("issuer")).toBe("RAMU");
    expect(uri.searchParams.get("period")).toBe("30");
    expect(() => authenticatorProvisioningUri(Buffer.alloc(10), "admin@example.test")).toThrow();
  });
});
