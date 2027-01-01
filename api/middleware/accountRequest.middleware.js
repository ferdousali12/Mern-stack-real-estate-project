import { errorHandler } from "../error.js";

export function privateAccountResponse(req, res, next) {
  res.set("Cache-Control", "private, no-store");
  next();
}

export function sameOriginAccountWrite(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  const site = req.get("Sec-Fetch-Site");
  if (site === "same-origin") return next();

  const origin = req.get("Origin");
  const requestOrigin = `${req.protocol}://${req.get("Host")}`;
  const appOrigin = process.env.APP_URL?.replace(/\/$/, "");
  if (site === "cross-site" || site === "same-site" ||
      (origin && origin !== appOrigin && origin !== requestOrigin)) {
    return next(errorHandler(403, "Open Aashiana directly to complete this action"));
  }

  return next();
}
