import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Time-clock secrets (worker PINs + the manager password) are hashed with
 * scrypt and stored as "salt:hash" (both hex). Node built-in — no extra deps.
 * Used by the unauthenticated kiosk and the admin setup actions/scripts.
 */

const KEYLEN = 32;

/** Hash a PIN / password → "saltHex:hashHex". */
export function hashSecret(secret: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(secret, salt, KEYLEN);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

/** Constant-time verify against a stored "salt:hash". Null/blank → false. */
export function verifySecret(secret: string, stored: string | null): boolean {
  if (!stored || !secret) return false;
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  let actual: Buffer;
  try {
    actual = scryptSync(secret, Buffer.from(saltHex, "hex"), KEYLEN);
  } catch {
    return false;
  }
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** A PIN must be 4–6 digits. Returns a normalized string or null. */
export function normalizePin(raw: string): string | null {
  const pin = (raw ?? "").trim();
  return /^\d{4,6}$/.test(pin) ? pin : null;
}

/** Worked milliseconds for a shift; open shifts count up to `now`. */
export function shiftMs(
  clockInAt: string,
  clockOutAt: string | null,
  now: number = Date.now(),
): number {
  const start = new Date(clockInAt).getTime();
  const end = clockOutAt ? new Date(clockOutAt).getTime() : now;
  return Math.max(0, end - start);
}

/** Format a millisecond duration as "Hh Mm" (e.g. "7h 32m"). */
export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${m}m`;
}
