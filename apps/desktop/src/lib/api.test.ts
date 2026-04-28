import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from "vitest";
import {
  ApiError,
  RateLimitError,
  FileTooLargeError,
  InvalidVoiceError,
  InvalidMimeError,
} from "@accent-ai/shared";

import { fetchVoiceCatalog, convertAudio, API_BASE_URL } from "./api";

function makeJsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function makeBinaryResponse(body: Blob, status = 200, contentType = "audio/mpeg") {
  return new Response(body, {
    status,
    headers: { "content-type": contentType },
  });
}

function makeErrorResponse(status: number, body: Record<string, unknown>) {
  return makeJsonResponse(body, status);
}

describe("fetchVoiceCatalog", () => {
  let fetchSpy: MockInstance;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("success: returns parsed AccentCatalog", async () => {
    const catalog = {
      accents: [
        {
          id: "british",
          label: "British",
          voices: [{ voiceId: "v1", name: "James", gender: "male", previewUrl: "" }],
        },
      ],
    };
    fetchSpy.mockResolvedValueOnce(makeJsonResponse(catalog));

    const result = await fetchVoiceCatalog();
    expect(result).toEqual(catalog);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("/api/voices"),
      expect.objectContaining({ signal: undefined })
    );
  });

  it("500 response → throws ApiError with status 500", async () => {
    fetchSpy.mockResolvedValue(
      makeErrorResponse(500, { error: "InternalError", message: "Server exploded" })
    );

    const err = await fetchVoiceCatalog().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(500);
  });

  it("network failure → throws ApiError with status 0", async () => {
    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));

    const err = await fetchVoiceCatalog().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
  });
});

describe("convertAudio", () => {
  let fetchSpy: MockInstance;
  const dummyBlob = new Blob(["audio-data"], { type: "audio/webm" });
  const voiceId = "voice-abc-123";

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("success: returns { blob, mimeType } and sends correct request", async () => {
    const audioBlob = new Blob(["mp3-data"], { type: "audio/mpeg" });
    fetchSpy.mockResolvedValueOnce(makeBinaryResponse(audioBlob));

    const result = await convertAudio({ audio: dummyBlob, voiceId, durationSeconds: 10 });

    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.mimeType).toBe("audio/mpeg");

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/convert`);
    expect(init.method).toBe("POST");

    const fd = init.body as FormData;
    expect(fd.get("voiceId")).toBe(voiceId);
    expect(fd.get("audio")).toBeInstanceOf(Blob);
    expect(fd.get("durationSeconds")).toBe("10");
  });

  it("success: mimeType defaults to audio/mpeg when header missing", async () => {
    const audioBlob = new Blob(["mp3-data"]);
    const mockRes = {
      ok: true,
      status: 200,
      headers: { get: (_name: string) => null },
      blob: async () => audioBlob,
      json: async () => ({}),
    } as unknown as Response;
    fetchSpy.mockResolvedValueOnce(mockRes);

    const result = await convertAudio({ audio: dummyBlob, voiceId });
    expect(result.mimeType).toBe("audio/mpeg");
  });

  it("413 response → throws FileTooLargeError", async () => {
    fetchSpy.mockResolvedValueOnce(
      makeErrorResponse(413, { error: "FileTooLarge", message: "Too big" })
    );

    await expect(convertAudio({ audio: dummyBlob, voiceId })).rejects.toThrow(FileTooLargeError);
  });

  it("429 with retryAfterSeconds: 12 → throws RateLimitError(12)", async () => {
    fetchSpy.mockResolvedValueOnce(
      makeErrorResponse(429, { error: "RateLimited", message: "Too many requests", retryAfterSeconds: 12 })
    );

    const err = await convertAudio({ audio: dummyBlob, voiceId }).catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.retryAfterSeconds).toBe(12);
  });

  it("400 with error: InvalidVoiceError → throws InvalidVoiceError", async () => {
    fetchSpy.mockResolvedValueOnce(
      makeErrorResponse(400, { error: "InvalidVoiceError", message: "Bad voice" })
    );

    await expect(convertAudio({ audio: dummyBlob, voiceId })).rejects.toThrow(InvalidVoiceError);
  });

  it("400 with error: InvalidMimeError → throws InvalidMimeError", async () => {
    fetchSpy.mockResolvedValueOnce(
      makeErrorResponse(400, { error: "InvalidMimeError", message: "Bad mime" })
    );

    await expect(convertAudio({ audio: dummyBlob, voiceId })).rejects.toThrow(InvalidMimeError);
  });

  it("500 → throws generic ApiError with status 500 and server message", async () => {
    fetchSpy.mockResolvedValueOnce(
      makeErrorResponse(500, { error: "InternalError", message: "Something broke" })
    );

    const err = await convertAudio({ audio: dummyBlob, voiceId }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(500);
    expect(err.message).toBe("Something broke");
  });

  it("network failure → throws ApiError with status 0 and 'Network error'", async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError("Network error"));

    const err = await convertAudio({ audio: dummyBlob, voiceId }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
    expect(err.message).toContain("Network error");
  });

  it("AbortController signal: when aborted, fetch sees the signal and function throws", async () => {
    const controller = new AbortController();

    fetchSpy.mockImplementationOnce((_url: string | URL | Request, init?: RequestInit) => {
      expect(init?.signal).toBe(controller.signal);
      const abortErr = new DOMException("The operation was aborted.", "AbortError");
      return Promise.reject(abortErr);
    });

    controller.abort();

    const err = await convertAudio({ audio: dummyBlob, voiceId, signal: controller.signal }).catch(
      (e) => e
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
  });
});
