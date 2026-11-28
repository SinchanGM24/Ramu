import { decryptAuthenticatorSecret, hashRecoveryCode } from "./authenticator-secrets";
import { matchTotp } from "./totp";
import { rateLimitFingerprint, RequestRateLimiter } from "../common/request-rate-limiter";

export interface AuthenticatorVerificationStore {
  getCiphertext(userId: string): Promise<string | null>;
  consumeCounter(userId: string, ciphertext: string, counter: number): Promise<boolean>;
  consumeRecoveryCode(userId: string, hash: string): Promise<boolean>;
}

/** Call only after verifying the password; never creates a session by itself. */
export async function verifyPlatformAuthenticator(input: {
  userId: string;
  ip: string;
  code: string;
  encryptionKey: string | undefined;
  store: AuthenticatorVerificationStore;
  limiter: RequestRateLimiter;
  nowMs?: number;
}): Promise<"authenticator" | "recovery" | null> {
  const fingerprint = rateLimitFingerprint(input.userId);
  await input.limiter.assert({ key: `platform-2fa-account:${fingerprint}`, limit: 8, windowMs: 15 * 60_000 });
  await input.limiter.assert({ key: `platform-2fa-ip:${rateLimitFingerprint(input.ip)}`, limit: 30, windowMs: 15 * 60_000 });
  const ciphertext = await input.store.getCiphertext(input.userId);
  if (!ciphertext) return null;
  if (/^\d{6}$/.test(input.code)) {
    const secret = decryptAuthenticatorSecret(ciphertext, input.userId, input.encryptionKey);
    try {
      const counter = matchTotp(secret, input.code, input.nowMs);
      if (counter !== null && await input.store.consumeCounter(input.userId, ciphertext, counter)) return "authenticator";
    } finally {
      secret.fill(0);
    }
    return null;
  }
  const hash = hashRecoveryCode(input.code);
  if (hash && await input.store.consumeRecoveryCode(input.userId, hash)) return "recovery";
  return null;
}
