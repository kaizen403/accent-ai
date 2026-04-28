import type { FastifyInstance } from "fastify";
import { ACCENT_CATALOG } from "../lib/voice-catalog.js";

export async function voicesRoutes(app: FastifyInstance) {
  app.get("/api/voices", async () => ACCENT_CATALOG);
}
