import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import type { FastifyInstance } from "fastify";
import { Readable } from "node:stream";
import { __setElevenLabsClient, type ElevenLabsClientLike } from "../lib/elevenlabs.js";

function buildMultipartPayload(fields: { name: string; value: string }[], file?: { fieldname: string; filename: string; content: Buffer; contentType: string }) {
  const boundary = "----TestBoundary" + Date.now();
  const parts: Buffer[] = [];

  for (const field of fields) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${field.name}"\r\n\r\n${field.value}\r\n`
    ));
  }

  if (file) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`
    ));
    parts.push(file.content);
    parts.push(Buffer.from("\r\n"));
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`));

  return {
    payload: Buffer.concat(parts),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

const VALID_VOICE_ID = "pqHfZKP75CvOlQylNhV4";
const FAKE_MP3 = Buffer.from("FAKE_MP3_BYTES");

function makeMockClient(overrideFn?: ElevenLabsClientLike["speechToSpeech"]["convert"]): ElevenLabsClientLike {
  return {
    speechToSpeech: {
      convert: overrideFn ?? (async () => Readable.from([FAKE_MP3])),
    },
  };
}

let app: FastifyInstance;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  const { buildApp } = await import("../app.js");
  app = await buildApp({ logger: false, multipartFileSizeLimit: 1024, rateLimitMax: 1000 });
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  __setElevenLabsClient(makeMockClient());
});

afterEach(() => {
  __setElevenLabsClient(null);
});

describe("POST /api/convert", () => {
  it("returns 200 with audio/mpeg for valid request", async () => {
    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake audio"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("audio/mpeg");
    expect(Buffer.from(res.rawPayload)).toEqual(FAKE_MP3);
  });

  it("returns 413 for file too large", async () => {
    const bigContent = Buffer.alloc(2048, "x");
    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: bigContent, contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(413);
  });

  it("returns 400 for invalid MIME type", async () => {
    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "img.png", content: Buffer.from("fake"), contentType: "image/png" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("InvalidMimeError");
  });

  it("returns 400 for invalid voiceId", async () => {
    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: "not-in-catalog" }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("InvalidVoiceError");
  });

  it("returns 400 for missing voiceId", async () => {
    const { payload, contentType } = buildMultipartPayload(
      [],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("InvalidVoiceError");
  });

  it("returns 400 for missing audio file", async () => {
    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }]
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(400);
  });

  it("returns 429 when SDK throws rate limit error", async () => {
    __setElevenLabsClient(makeMockClient(async () => {
      const err = new Error("rate limited") as any;
      err.statusCode = 429;
      err.headers = { "retry-after": "12" };
      throw err;
    }));

    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(429);
    expect(res.json().retryAfterSeconds).toBe(12);
  });

  it("returns 500 (masked) when SDK throws 401 auth error", async () => {
    __setElevenLabsClient(makeMockClient(async () => {
      const err = new Error("unauthorized") as any;
      err.statusCode = 401;
      throw err;
    }));

    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(500);
    expect(res.json().message).not.toContain("auth");
  });

  it("returns 504 when SDK throws timeout error", async () => {
    __setElevenLabsClient(makeMockClient(async () => {
      const err = new Error("request timeout") as any;
      err.code = "ETIMEDOUT";
      throw err;
    }));

    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(504);
  });

  it("returns 502 when SDK throws generic error", async () => {
    __setElevenLabsClient(makeMockClient(async () => {
      throw new Error("something broke");
    }));

    const { payload, contentType } = buildMultipartPayload(
      [{ name: "voiceId", value: VALID_VOICE_ID }],
      { fieldname: "audio", filename: "rec.webm", content: Buffer.from("fake"), contentType: "audio/webm" }
    );

    const res = await app.inject({
      method: "POST",
      url: "/api/convert",
      payload,
      headers: { "content-type": contentType },
    });

    expect(res.statusCode).toBe(502);
  });
});
