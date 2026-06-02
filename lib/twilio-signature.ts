import crypto from "node:crypto";

/**
 * Validates Twilio's X-Twilio-Signature for an incoming webhook.
 *
 * Twilio signs: the exact request URL it called, followed by every POST param
 * appended in alphabetical order as key+value (no separators), HMAC-SHA1'd with
 * the account Auth Token and base64-encoded.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export function isValidTwilioSignature(opts: {
  signature: string | null;
  url: string;
  params: Record<string, string>;
  authToken: string;
}): boolean {
  const { signature, url, params, authToken } = opts;
  if (!signature) return false;

  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + params[key], url);

  const expected = crypto
    .createHmac("sha1", authToken)
    .update(Buffer.from(data, "utf-8"))
    .digest("base64");

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
