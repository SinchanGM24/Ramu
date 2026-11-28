import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { beginAuthenticatorEnrollment, confirmAuthenticatorEnrollment } from "../src/platform/authenticator-enrollment";
import { decryptAuthenticatorSecret, hashRecoveryCode } from "../src/platform/authenticator-secrets";
import { totpAt } from "../src/platform/totp";

describe("platform authenticator enrollment", () => {
  it("binds setup to its session, checks the code, and persists only encrypted secrets and recovery hashes", async () => {
    const input = { userId: "user-1", sessionId: "session-1", email: "admin@example.test", encryptionKey: randomBytes(32).toString("base64url"), nowMs: 3_000_000 };
    const setup = beginAuthenticatorEnrollment(input);
    const payload = JSON.parse(decryptAuthenticatorSecret(setup.pending, `enroll:${input.userId}:${input.sessionId}`, input.encryptionKey).toString());
    const secret = Buffer.from(payload.secret, "base64url");
    const save = vi.fn().mockResolvedValue(true);
    const result = await confirmAuthenticatorEnrollment({ ...input, pending: setup.pending, code: totpAt(secret, 100), save });
    expect(result?.recoveryCodes).toHaveLength(10);
    expect(new Set(result?.recoveryCodes).size).toBe(10);
    expect(save).toHaveBeenCalledOnce();
    expect(decryptAuthenticatorSecret(save.mock.calls[0][1], input.userId, input.encryptionKey)).toEqual(secret);
    expect(save.mock.calls[0][3]).toEqual(result?.recoveryCodes.map(hashRecoveryCode));
    await expect(confirmAuthenticatorEnrollment({ ...input, sessionId: "other", pending: setup.pending, code: totpAt(secret, 100), save })).rejects.toThrow();
    expect(await confirmAuthenticatorEnrollment({ ...input, nowMs: input.nowMs + 600_000, pending: setup.pending, code: totpAt(secret, 120), save })).toBeNull();
  });
  it("does not save when verification fails", async () => {
    const input = { userId: "user-1", sessionId: "session-1", email: "admin@example.test", encryptionKey: randomBytes(32).toString("base64url"), nowMs: 3_000_000 };
    const setup = beginAuthenticatorEnrollment(input);
    const save = vi.fn();
    expect(await confirmAuthenticatorEnrollment({ ...input, pending: setup.pending, code: "invalid", save })).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });
});
