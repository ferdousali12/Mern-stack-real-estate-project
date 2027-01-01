import RevokedSession from "../model/revokedSession.model.js";
import { readSession, sessionKey } from "../utils/sessions.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";

const getSessionUser = async (token, decoded) => {
  const [user, revoked] = await Promise.all([
    User.findById(decoded.id).select("username email role status +sessionVersion"),
    RevokedSession.exists({ _id: sessionKey(token) }),
  ]);
  return !revoked && (decoded.sv ?? 0) === (user?.sessionVersion ?? 0) ? user : null;
};

/**
 * Verify the cookie token and load the live user record. Controllers rely on
 * `req.authUser` for role/status checks, so it must always be populated here
 * rather than in individual routes.
 */
export const verifyUser = async (req, res, next) => {
  const token = req.cookies?.access_token;

  if (!token) {
    return next(errorHandler(401, "You must be signed in"));
  }

  let decoded;
  try {
    decoded = readSession(token);
  } catch {
    return next(errorHandler(401, "Your session is invalid or has expired"));
  }

  try {
    const user = await getSessionUser(token, decoded);

    if (!user) {
      return next(errorHandler(401, "Your session is invalid or has expired"));
    }

    if (user.status === "disabled") {
      return next(errorHandler(403, "Your account has been disabled"));
    }

    req.user = { ...decoded, id: String(user._id) };
    req.authUser = user;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Best-effort auth for public endpoints: a valid cookie sets req.user, but a
 * missing or invalid cookie is not an error. Never blocks the request.
 */
export const optionalUser = async (req, res, next) => {
  const token = req.cookies?.access_token;

  if (!token) return next();

  try {
    const decoded = readSession(token);
    const user = await getSessionUser(token, decoded);
    if (user && user.status !== "disabled") {
      req.user = { ...decoded, id: String(user._id) };
    }
  } catch {
    // Ignore invalid/expired sessions for public reads.
  }

  next();
};

export const requireRole =
  (...roles) =>
  async (req, res, next) => {
    try {
      const user = req.authUser || (await User.findById(req.user.id).select("role status"));

      if (!user) {
        return next(errorHandler(401, "Your session is invalid"));
      }

      if (user.status === "disabled") {
        return next(errorHandler(403, "Your account has been disabled"));
      }

      if (!roles.includes(user.role)) {
        return next(
          errorHandler(
            403,
            `This action requires one of these roles: ${roles.join(", ")}`,
          ),
        );
      }

      req.authUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };
