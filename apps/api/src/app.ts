import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import multipart from "@fastify/multipart";
import { MAX_UPLOAD_BYTES } from "@accent-ai/shared";
import { config, corsOrigins } from "./config.js";
import { errorHandler } from "./lib/errors.js";
import { registerRoutes } from "./routes/index.js";

export type BuildAppOptions = {
  logger?: boolean;
  multipartFileSizeLimit?: number;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
};

export async function buildApp(opts: BuildAppOptions = {}) {
  const isTest = config.NODE_ENV === "test" || opts.logger === false;

  const app = Fastify({
    logger: isTest ? false : config.NODE_ENV === "production" ? true : { transport: { target: "pino-pretty" } },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("CORS blocked"), false);
    },
    credentials: false,
  });

  await app.register(rateLimit, {
    global: true,
    max: opts.rateLimitMax ?? config.RATE_LIMIT_MAX,
    timeWindow: opts.rateLimitWindowMs ?? config.RATE_LIMIT_WINDOW_MS,
    errorResponseBuilder: (_req, ctx) => ({
      error: "RateLimited",
      message: "Too many requests",
      retryAfterSeconds: Math.ceil(ctx.ttl / 1000),
    }),
  });

  await app.register(multipart, {
    limits: {
      fileSize: opts.multipartFileSizeLimit ?? MAX_UPLOAD_BYTES,
      files: 1,
    },
  });

  app.setErrorHandler(errorHandler);

  await registerRoutes(app);

  return app;
}
