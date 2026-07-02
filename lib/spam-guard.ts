/**
 * Spam / abuse protection for the WhatsApp webhook. Every inbound message costs
 * an LLM call + DB writes and can create real appointments, so we gate four
 * things, all tunable via env (set any threshold to 0 to disable that check):
 *
 *   1. Per-number rate limit — burst + hourly + daily caps per phone number.
 *   2. Message-size cap       — truncate oversized bodies (token-cost control).
 *   3. Booking cap            — max upcoming appointments per client.
 *   4. Global circuit breaker — cap on total bot replies/hour across everyone.
 *
 * State is in-memory (single instance behind ngrok). It resets on restart,
 * which is fine: the caps exist to blunt abuse, not to be a billing ledger.
 */

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export type OnLimit = "handoff" | "warn" | "silent";

export const spamConfig = {
  // Master switch. Set SPAM_GUARD_ENABLED=false to turn the whole guard off.
  enabled: process.env.SPAM_GUARD_ENABLED !== "false",
  // Per-number rate limit.
  burstMax: num("SPAM_BURST_MAX", 5),
  burstWindowSec: num("SPAM_BURST_WINDOW_SEC", 10),
  hourlyMax: num("SPAM_HOURLY_MAX", 30),
  dailyMax: num("SPAM_DAILY_MAX", 150),
  // How long a tripped number stays limited (and the bot stays quiet to it).
  cooldownSec: num("SPAM_COOLDOWN_SEC", 3600),
  // Message-size cap (characters). 0 disables.
  maxChars: num("SPAM_MAX_CHARS", 1500),
  // Max upcoming (non-cancelled, future) appointments per client. 0 disables.
  maxUpcomingBookings: num("SPAM_MAX_UPCOMING_BOOKINGS", 3),
  // Global circuit breaker: max bot LLM replies/hour across all users. 0 off.
  globalHourlyMax: num("SPAM_GLOBAL_HOURLY_MAX", 500),
  // What to do when a number trips the rate limit.
  onLimit: (process.env.SPAM_ON_LIMIT as OnLimit) || "handoff",
};

const DAY_MS = 86_400_000;

// phone → recent inbound timestamps (ms), pruned to the last 24h.
const hits = new Map<string, number[]>();
// phone → ms timestamp until which the number is rate-limited (cooldown).
const trippedUntil = new Map<string, number>();
// Timestamps (ms) of bot LLM replies in the last hour (global breaker).
const globalHits: number[] = [];

export type RateState = "ok" | "tripped" | "cooldown";

export interface RateResult {
  state: RateState;
  /** Which window was exceeded on a fresh trip: "burst" | "hourly" | "daily". */
  reason?: string;
}

/**
 * Records this inbound message and evaluates the per-number rate limit.
 * - "cooldown": the number is already limited → caller should drop silently
 *   (cheapest path: no DB, no LLM).
 * - "tripped":  this message just crossed a limit → caller applies onLimit.
 * - "ok":       under all limits → process normally.
 */
export function checkInbound(phone: string): RateResult {
  if (!spamConfig.enabled) return { state: "ok" };
  const now = Date.now();

  const until = trippedUntil.get(phone) ?? 0;
  if (now < until) return { state: "cooldown" };

  const arr = (hits.get(phone) ?? []).filter((t) => now - t < DAY_MS);
  arr.push(now);
  hits.set(phone, arr);

  const within = (sec: number) =>
    arr.reduce((c, t) => (now - t <= sec * 1000 ? c + 1 : c), 0);

  let reason: string | undefined;
  if (spamConfig.burstMax && within(spamConfig.burstWindowSec) > spamConfig.burstMax)
    reason = "burst";
  else if (spamConfig.hourlyMax && within(3600) > spamConfig.hourlyMax)
    reason = "hourly";
  else if (spamConfig.dailyMax && within(86400) > spamConfig.dailyMax)
    reason = "daily";

  if (reason) {
    // In "warn" mode the bot stays responsive so the customer can always finish
    // booking — we warn but never enter the silent cooldown. The hard modes
    // (handoff/silent) keep the cooldown to cheaply absorb a sustained flood.
    if (spamConfig.onLimit !== "warn") {
      trippedUntil.set(phone, now + spamConfig.cooldownSec * 1000);
    }
    return { state: "tripped", reason };
  }
  return { state: "ok" };
}

/** Enforces the message-size cap; truncates oversized bodies. */
export function clampMessage(body: string): { text: string; truncated: boolean } {
  if (!spamConfig.enabled || !spamConfig.maxChars || body.length <= spamConfig.maxChars)
    return { text: body, truncated: false };
  return { text: body.slice(0, spamConfig.maxChars), truncated: true };
}

/** Global circuit breaker: is the bot under its hourly reply cap? */
export function globalReplyAllowed(): boolean {
  if (!spamConfig.enabled || !spamConfig.globalHourlyMax) return true;
  const now = Date.now();
  while (globalHits.length && now - globalHits[0] > 3_600_000) globalHits.shift();
  return globalHits.length < spamConfig.globalHourlyMax;
}

/** Record that the bot made one LLM reply (feeds the global breaker). */
export function recordGlobalReply(): void {
  if (spamConfig.enabled && spamConfig.globalHourlyMax) globalHits.push(Date.now());
}
