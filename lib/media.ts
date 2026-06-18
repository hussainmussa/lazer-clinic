/**
 * Inbound WhatsApp media handling. Twilio delivers media as a `MediaUrl0` (plus
 * `MediaContentType0`) on the webhook; the URL is Twilio-hosted and needs the
 * account's basic-auth to fetch. From there:
 *   - audio (voice notes) → transcribed to text via OpenAI Whisper,
 *   - images (photos)     → fetched as bytes for the multimodal model.
 */

/** Fetches Twilio-hosted media bytes (authenticated) and its content type. */
export async function fetchTwilioMedia(
  url: string,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const headers: Record<string, string> = {};
  if (sid && token) {
    headers.Authorization =
      "Basic " + Buffer.from(`${sid}:${token}`).toString("base64");
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`twilio media fetch failed: ${res.status}`);
  const contentType =
    res.headers.get("content-type") ?? "application/octet-stream";
  const bytes = new Uint8Array(await res.arrayBuffer());
  return { bytes, contentType };
}

export function isAudioType(t: string): boolean {
  return t.startsWith("audio/") || t === "application/ogg";
}

export function isImageType(t: string): boolean {
  return t.startsWith("image/");
}

/**
 * Transcribes an audio clip to text (OpenAI Whisper). Auto-detects language, so
 * Arabic/Hebrew/English voice notes all work. Returns "" on any failure so the
 * caller can fall back gracefully.
 */
export async function transcribeAudio(
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return "";
  const ext = contentType.includes("ogg")
    ? "ogg"
    : contentType.includes("mpeg") || contentType.includes("mp3")
      ? "mp3"
      : contentType.includes("amr")
        ? "amr"
        : contentType.includes("wav")
          ? "wav"
          : "audio";
  const form = new FormData();
  form.append(
    "file",
    new Blob([bytes as BlobPart], { type: contentType }),
    `voice.${ext}`,
  );
  form.append("model", "whisper-1");
  try {
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    if (!res.ok) {
      console.error("[media] transcription failed:", res.status, await res.text());
      return "";
    }
    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  } catch (err) {
    console.error("[media] transcription error:", err);
    return "";
  }
}
