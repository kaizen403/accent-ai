import type { FastifyInstance } from "fastify";
import {
  ALLOWED_AUDIO_MIME_TYPES,
  InvalidMimeError,
  InvalidVoiceError,
  FileTooLargeError,
  ApiError,
  RateLimitError,
} from "@accent-ai/shared";
import { isVoiceIdAllowed } from "../lib/voice-catalog.js";
import { getElevenLabsClient, STS_MODEL_ID, STS_OUTPUT_FORMAT } from "../lib/elevenlabs.js";

export async function convertRoutes(app: FastifyInstance) {
  app.post("/api/convert", async (req, reply) => {
    let data;
    try {
      data = await req.file();
    } catch (err: unknown) {
      const e = err as { code?: string };
      if (e.code === "FST_REQ_FILE_TOO_LARGE") throw new FileTooLargeError();
      throw err;
    }

    if (!data) {
      return reply.code(400).send({ error: "BadRequest", message: "Missing audio file" });
    }

    const mime = (data.mimetype || "").toLowerCase();
    if (!(ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(mime)) {
      throw new InvalidMimeError();
    }

    const voiceIdField = data.fields.voiceId as { value?: string } | undefined;
    const voiceId = voiceIdField?.value;
    if (!voiceId || !isVoiceIdAllowed(voiceId)) {
      throw new InvalidVoiceError();
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    for await (const chunk of data.file) {
      chunks.push(chunk);
      totalBytes += chunk.length;
      if (data.file.truncated) {
        throw new FileTooLargeError();
      }
    }
    const audioBuffer = Buffer.concat(chunks, totalBytes);
    const audioBlob = new Blob([audioBuffer], { type: mime });

    const client = getElevenLabsClient();
    let upstream: NodeJS.ReadableStream;
    try {
      upstream = await client.speechToSpeech.convert(voiceId, {
        audio: audioBlob,
        model_id: STS_MODEL_ID,
        output_format: STS_OUTPUT_FORMAT,
        remove_background_noise: true,
      });
    } catch (err: unknown) {
      const e = err as { statusCode?: number; status?: number; response?: { status?: number }; headers?: Record<string, string>; code?: string; message?: string };
      const status = e.statusCode ?? e.status ?? e.response?.status;
      const msg = e.message ?? "ElevenLabs upstream error";

      if (status === 401) {
        req.log.error({ err }, "ElevenLabs auth failure");
        throw new ApiError(500, "Server misconfigured");
      }
      if (status === 429) {
        const retryAfter = Number(e.headers?.["retry-after"]) || 30;
        throw new RateLimitError(retryAfter);
      }
      if (status && status >= 400 && status < 500) {
        req.log.warn({ err }, "ElevenLabs client error");
        throw new ApiError(502, "Upstream rejected request");
      }
      const isTimeout = e.code === "ECONNABORTED" || e.code === "ETIMEDOUT" || /timeout/i.test(msg);
      if (isTimeout) {
        throw new ApiError(504, "Upstream timeout");
      }
      req.log.error({ err }, "ElevenLabs upstream failure");
      throw new ApiError(502, "Upstream error");
    }

    reply.header("content-type", "audio/mpeg");
    reply.header("cache-control", "no-store");
    return reply.send(upstream);
  });
}
