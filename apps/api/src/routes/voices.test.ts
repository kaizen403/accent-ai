import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import type { AccentCatalog } from "@accent-ai/shared";

let app: FastifyInstance;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  const { buildApp } = await import("../app.js");
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

describe("GET /api/voices", () => {
  it("returns 200", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/voices",
    });

    expect(res.statusCode).toBe(200);
  });

  it("returns AccentCatalog with exactly 4 accents", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/voices",
    });

    const body = res.json() as AccentCatalog;
    expect(body.accents).toHaveLength(4);
  });

  it("response body matches AccentCatalog structure", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/voices",
    });

    const body = res.json() as AccentCatalog;
    for (const entry of body.accents) {
      expect(entry.id).toBeDefined();
      expect(entry.label).toBeDefined();
      expect(entry.voices).toBeDefined();
      expect(Array.isArray(entry.voices)).toBe(true);
      for (const voice of entry.voices) {
        expect(voice.voiceId).toBeDefined();
        expect(voice.name).toBeDefined();
        expect(voice.gender).toBeDefined();
      }
    }
  });
});
