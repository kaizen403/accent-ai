import type { FastifyInstance } from "fastify";
import { healthRoutes } from "./health.js";
import { voicesRoutes } from "./voices.js";
import { convertRoutes } from "./convert.js";

export async function registerRoutes(app: FastifyInstance) {
  await app.register(healthRoutes);
  await app.register(voicesRoutes);
  await app.register(convertRoutes);
}
