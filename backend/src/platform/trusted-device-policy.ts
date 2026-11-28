import { trustedDeviceTokenHash } from "./trusted-device";

export interface TrustedDeviceStore {
  /** True only for an unrevoked device belonging to the given user. */
  isTrusted(userId: string, tokenHash: string): Promise<boolean>;
}

/** Call only after validating the account password. Missing information fails closed. */
export async function isKnownPlatformDevice(input: {
  userId: string;
  token: string | undefined;
  store: TrustedDeviceStore;
}): Promise<boolean> {
  if (!input.token) return false;
  const tokenHash = trustedDeviceTokenHash(input.token);
  if (!tokenHash) return false;
  return input.store.isTrusted(input.userId, tokenHash);
}
