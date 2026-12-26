import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors.js";

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
};

// Internal details are logged, never returned to the client.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") } });
    return;
  }
  // Prisma: unique constraint, and missing related record.
  if (err?.code === "P2002") {
    res.status(409).json({ error: { code: "CONFLICT", message: "This record already exists" } });
    return;
  }
  if (err?.code === "P2003" || err?.code === "P2025") {
    res.status(400).json({ error: { code: "INVALID_REFERENCE", message: "A referenced record does not exist" } });
    return;
  }
  const status = typeof err?.status === "number" && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status === 500
      ? { code: "INTERNAL_ERROR", message: "Unexpected error" }
      : { code: "BAD_REQUEST", message: "Invalid request" },
  });
};
