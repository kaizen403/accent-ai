import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ApiError } from "@accent-ai/shared";

export function errorHandler(error: FastifyError, req: FastifyRequest, reply: FastifyReply) {
  if (error.code === "FST_REQ_FILE_TOO_LARGE" || error.statusCode === 413) {
    return reply.code(413).send({ error: "FileTooLarge", message: "Audio file too large (max 25MB)" });
  }
  if (error.statusCode === 429) {
    const retryAfter = (reply.getHeader("retry-after") as string) ?? "60";
    return reply.code(429).header("retry-after", retryAfter).send({ error: "RateLimited", message: "Too many requests", retryAfterSeconds: Number(retryAfter) });
  }
  if (error instanceof ApiError) {
    return reply.code(error.status).send({ error: error.name, message: error.message, ...(error.retryAfterSeconds ? { retryAfterSeconds: error.retryAfterSeconds } : {}) });
  }
  req.log.error({ err: error }, "unhandled error");
  return reply.code(error.statusCode ?? 500).send({ error: "InternalError", message: "Internal server error" });
}
