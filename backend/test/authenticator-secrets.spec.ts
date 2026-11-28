import { randomBytes } from "crypto";
import { describe, expect, it } from "vitest";
import { createRecoveryCode, decryptAuthenticatorSecret, encryptAuthenticatorSecret, hashRecoveryCode } from "../src/platform/authenticator-secrets";

describe("platform authenticator secrets", () => {
  const key = randomBytes(32).toString("base64url");
  it("encrypts with unique nonces and binds the secret to the account", () => {
    const secret = randomBytes(20);
    const first = encryptAuthenticatorSecret(secret, "user-1", key);
    expect(encryptAuthenticatorSecret(secret, "user-1", key)).not.toBe(first);
    expect(decryptAuthenticatorSecret(first, "user-1", key)).toEqual(secret);
    expect(() => decryptAuthenticatorSecret(first, "user-2", key)).toThrow();
    expect(() => decryptAuthenticatorSecret(first, "user-1", randomBytes(32).toString("base64url"))).toThrow();
    const parts = first.split(".");
    parts[2] = randomBytes(16).toString("base64url");
    expect(() => decryptAuthenticatorSecret(parts.join("."), "user-1", key)).toThrow();
  });
  it("rejects missing and malformed keys", () => {
    expect(() => encryptAuthenticatorSecret(Buffer.from("secret"), "user-1", undefined)).toThrow();
    expect(() => encryptAuthenticatorSecret(Buffer.from("secret"), "user-1", "short")).toThrow();
  });
  it("generates recovery codes with canonical, non-reversible verifiers", () => {
    const code = createRecoveryCode();
    expect(code).toMatch(/^(?:[0-9A-F]{4}-){7}[0-9A-F]{4}$/);
    expect(hashRecoveryCode(code)).toBe(hashRecoveryCode(code.toLowerCase().replace(/-/g, "")));
    expect(hashRecoveryCode(code)).toHaveLength(64);
    expect(hashRecoveryCode("invalid")).toBeNull();
  });
});
