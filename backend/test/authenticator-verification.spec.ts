import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";
import { createRecoveryCode, encryptAuthenticatorSecret, hashRecoveryCode } from "../src/platform/authenticator-secrets";
import { verifyPlatformAuthenticator } from "../src/platform/authenticator-verification";
import { totpAt } from "../src/platform/totp";

describe("platform authenticator verification", () => {
  function fixture() {
    const userId = "user-1";
    const key = randomBytes(32).toString("base64url");
    const secret = randomBytes(20);
    const ciphertext = encryptAuthenticatorSecret(secret, userId, key);
    let lastCounter = 99;
    const recovery = createRecoveryCode();
    let unusedHash: string | null = hashRecoveryCode(recovery);
    const store = {
      getCiphertext: vi.fn().mockResolvedValue(ciphertext),
      consumeCounter: vi.fn(async (_id: string, value: string, counter: number) => {
        if (value !== ciphertext || counter <= lastCounter) return false;
        lastCounter = counter;
        return true;
      }),
      consumeRecoveryCode: vi.fn(async (_id: string, hash: string) => {
        if (hash !== unusedHash) return false;
        unusedHash = null;
        return true;
      }),
    };
    const input = { userId, ip: "127.0.0.1", encryptionKey: key, store, limiter: RequestRateLimiter.withClock(() => 1), nowMs: 3_000_000 };
    return { input, secret, recovery, store };
  }
  it("accepts a valid authenticator code once", async () => {
    const { input, secret } = fixture();
    const code = totpAt(secret, 100);
    expect(await verifyPlatformAuthenticator({ ...input, code })).toBe("authenticator");
    expect(await verifyPlatformAuthenticator({ ...input, code })).toBeNull();
  });
  it("consumes a recovery code once and rejects invalid codes", async () => {
    const { input, recovery } = fixture();
    expect(await verifyPlatformAuthenticator({ ...input, code: "wrong" })).toBeNull();
    expect(await verifyPlatformAuthenticator({ ...input, code: recovery })).toBe("recovery");
    expect(await verifyPlatformAuthenticator({ ...input, code: recovery })).toBeNull();
  });
  it("limits attempts for the account even when the IP changes", async () => {
    const { input, store } = fixture();
    for (let i = 0; i < 8; i++) await verifyPlatformAuthenticator({ ...input, ip: `192.0.2.${i}`, code: "wrong" });
    await expect(verifyPlatformAuthenticator({ ...input, ip: "192.0.2.9", code: "wrong" })).rejects.toThrow();
    expect(store.getCiphertext).toHaveBeenCalledTimes(8);
  });
});
