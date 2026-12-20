import { randomUUID } from "node:crypto";

export function apiError(err, req, res, next) {
  if (res.headersSent) return next(err);
  const hint = err.statusCode || err.status;
  let statusCode = Number.isInteger(hint) && hint >= 400 && hint <= 599 ? hint : 500;
  let message = err.message || "Request failed";

  if (err.type === "entity.too.large") {
    statusCode = 413;
    message = "That request is too large. Images are uploaded separately and each must be 5 MB or smaller.";
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "Username or email is already in use";
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body contains invalid JSON";
  }

  if (statusCode >= 500) {
    const requestId = randomUUID();
    console.error(JSON.stringify({ event: "api-error", requestId, statusCode }));
    res.set("X-Request-Id", requestId);
    return res.status(statusCode).json({
      success: false,
      statusCode,
      message: statusCode === 503 ? "Service temporarily unavailable" : "Internal Server Error",
      requestId,
    });
  }

  return res.status(statusCode).json({ success: false, statusCode, message });
}
