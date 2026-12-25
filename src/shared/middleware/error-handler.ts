import type { ErrorRequestHandler, RequestHandler } from "express";

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
};

// Internal details are logged, never returned to the client.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = typeof err?.status === "number" && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status === 500
      ? { code: "INTERNAL_ERROR", message: "Unexpected error" }
      : { code: "BAD_REQUEST", message: "Invalid request" },
  });
};
