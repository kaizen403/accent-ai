import {
  ApiError,
  RateLimitError,
  FileTooLargeError,
  InvalidVoiceError,
  InvalidMimeError,
  type AccentCatalog,
} from "@accent-ai/shared";

const RAW_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
export const API_BASE_URL: string = RAW_BASE.replace(/\/$/, "");

interface ServerErrorBody {
  error?: string;
  message?: string;
  retryAfterSeconds?: number;
}

async function parseErrorBody(res: Response): Promise<ServerErrorBody> {
  try {
    const ct = res.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) return (await res.json()) as ServerErrorBody;
    return {};
  } catch (_) {
    return {};
  }
}

function mapError(status: number, body: ServerErrorBody): Error {
  const tag = body.error ?? "";
  const message = body.message ?? `Request failed (${status})`;
  if (status === 413 || tag === "FileTooLargeError" || tag === "FileTooLarge") return new FileTooLargeError();
  if (status === 429 || tag === "RateLimitError" || tag === "RateLimited") {
    return new RateLimitError(body.retryAfterSeconds ?? 30);
  }
  if (tag === "InvalidVoiceError") return new InvalidVoiceError();
  if (tag === "InvalidMimeError") return new InvalidMimeError();
  return new ApiError(status, message);
}

export async function fetchVoiceCatalog(opts?: { signal?: AbortSignal }): Promise<AccentCatalog> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/voices`, { signal: opts?.signal });
  } catch (err) {
    throw new ApiError(0, err instanceof Error ? err.message : "Network error");
  }
  if (!res.ok) throw mapError(res.status, await parseErrorBody(res));
  return (await res.json()) as AccentCatalog;
}

export interface ConvertAudioInput {
  audio: Blob;
  voiceId: string;
  durationSeconds?: number;
  signal?: AbortSignal;
}

export interface ConvertAudioResult {
  blob: Blob;
  mimeType: string;
}

export async function convertAudio({
  audio,
  voiceId,
  durationSeconds,
  signal,
}: ConvertAudioInput): Promise<ConvertAudioResult> {
  const fd = new FormData();
  fd.append("voiceId", voiceId);
  if (typeof durationSeconds === "number") fd.append("durationSeconds", String(durationSeconds));
  fd.append("audio", audio, "recording.webm");

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/convert`, { method: "POST", body: fd, signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(0, "Request aborted");
    }
    throw new ApiError(0, err instanceof Error ? err.message : "Network error");
  }
  if (!res.ok) throw mapError(res.status, await parseErrorBody(res));
  const mimeType = res.headers.get("content-type") ?? "audio/mpeg";
  const blob = await res.blob();
  return { blob, mimeType };
}
