import { randomBytes } from "node:crypto";
import { createRecoveryCode, decryptAuthenticatorSecret, encryptAuthenticatorSecret, hashRecoveryCode } from "./authenticator-secrets";
import { authenticatorProvisioningUri, encodeBase32, matchTotp } from "./totp";

const enrollmentLifetimeMs = 10 * 60_000;

/** The encrypted pending enrollment is bound to the authenticated platform session. */
export function beginAuthenticatorEnrollment(input: { userId: string; sessionId: string; email: string; encryptionKey: string | undefined; nowMs?: number }) {
  const secret = randomBytes(20);
  try {
    const payload = Buffer.from(JSON.stringify({ secret: secret.toString("base64url"), expiresAt: (input.nowMs ?? Date.now()) + enrollmentLifetimeMs }));
    const pending = encryptAuthenticatorSecret(payload, `enroll:${input.userId}:${input.sessionId}`, input.encryptionKey);
    payload.fill(0);
    return { pending, manualKey: encodeBase32(secret), provisioningUri: authenticatorProvisioningUri(secret, input.email) };
  } finally {
    secret.fill(0);
  }
}

export async function confirmAuthenticatorEnrollment(input: {
  userId: string; sessionId: string; pending: string; code: string; encryptionKey: string | undefined; nowMs?: number;
  save: (userId: string, ciphertext: string, counter: number, recoveryHashes: string[]) => Promise<boolean>;
}) {
  const now = input.nowMs ?? Date.now();
  const payload = decryptAuthenticatorSecret(input.pending, `enroll:${input.userId}:${input.sessionId}`, input.encryptionKey);
  let secret: Buffer | undefined;
  try {
    const decoded: unknown = JSON.parse(payload.toString("utf8"));
    if (!decoded || typeof decoded !== "object" || !("expiresAt" in decoded) || !("secret" in decoded) || typeof decoded.expiresAt !== "number" || decoded.expiresAt <= now || decoded.expiresAt > now + enrollmentLifetimeMs || typeof decoded.secret !== "string" || !/^[A-Za-z0-9_-]{27}$/.test(decoded.secret)) return null;
    secret = Buffer.from(decoded.secret, "base64url");
    if (secret.length !== 20) return null;
    const counter = matchTotp(secret, input.code, now);
    if (counter === null) return null;
    const codes = Array.from({ length: 10 }, createRecoveryCode);
    const hashes = codes.map((code) => hashRecoveryCode(code)!);
    const ciphertext = encryptAuthenticatorSecret(secret, input.userId, input.encryptionKey);
    if (!await input.save(input.userId, ciphertext, counter, hashes)) return null;
    return { recoveryCodes: codes };
  } finally {
    payload.fill(0);
    secret?.fill(0);
  }
}
