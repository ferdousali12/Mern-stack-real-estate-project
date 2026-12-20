import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
import RevokedSession from "../model/revokedSession.model.js";
import { cookieOptions, issueSession, readSession, sessionKey, validNewPassword, newPasswordMessage } from "../utils/sessions.js";
import { createHash, randomBytes } from "node:crypto";
import { errorHandler } from "../error.js";
import { acceptPendingInvites } from "../utils/companyInvites.js";
import { getPasswordResetUrl, sendPasswordResetEmail } from "../services/mailer.js";

const dummyPasswordHash = bcrypt.hash("unused-account-password", 10);

const toPublicUser = (user) => {
  const publicUser = user.toObject();
  delete publicUser.password;
  delete publicUser.sessionVersion;
  publicUser.role = publicUser.role || "buyer";
  return publicUser;
};

export const signup = async (req, res, next) => {
  const username =
    typeof req.body?.username === "string" ? req.body?.username.trim() : "";
  const email =
    typeof req.body?.email === "string"
      ? req.body?.email.trim().toLowerCase()
      : "";
  const { password } = req.body ?? {};
  const role = req.body?.role ?? "buyer";

  if (!username || !email || !password) {
    return next(errorHandler(400, "Username, email, and password are required"));
  }

  if (!["buyer", "owner", "agent", "company", "provider"].includes(role)) {
    return next(
      errorHandler(400, "Role must be buyer, owner, agent, company, or provider"),
    );
  }

  if (!validNewPassword(password)) return next(errorHandler(400, newPasswordMessage));

  try {
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });

    if (existingUser) {
      return next(errorHandler(409, "Username or email is already in use"));
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      username,
      email,
      password: hashedPassword,
      role,
    });

    await newUser.save();

    // A pending company invite wins over the role picked on the form.
    await acceptPendingInvites(newUser);

    issueSession(res, newUser).status(201).json(toPublicUser(newUser));
  } catch (err) {
    next(err);
  }
};

export const signin = async (req, res, next) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body?.email.trim().toLowerCase()
      : "";
  const { password } = req.body ?? {};
  const remember = req.body?.remember === true;

  if (!email || typeof password !== "string" || !password || Buffer.byteLength(password) > 1024) {
    return next(errorHandler(400, "Email and password are required"));
  }

  try {
    const validUser = await User.findOne({ email }).select("+sessionVersion");

    const validPassword = await bcrypt.compare(password, validUser?.password || await dummyPasswordHash);
    if (!validUser || !validPassword) return next(errorHandler(401, "Wrong credentials"));
    if (validUser.status === "disabled") {
      return next(errorHandler(403, "Your account has been disabled"));
    }

    // Join any company that invited this email before issuing the session.
    await acceptPendingInvites(validUser);

    issueSession(res, validUser, remember).status(200).json(toPublicUser(validUser));
  } catch (err) {
    next(err);
  }
};

const RESET_MINUTES = 30;
const RESET_LIFETIME_MS = RESET_MINUTES * 60 * 1000;
const RESET_COOLDOWN_MS = 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_REQUEST_MESSAGE =
  "If an active account matches that email, you’ll receive a password reset link.";
const INVALID_RESET_MESSAGE = "This reset link is invalid or has expired. Request a new link.";

const hashResetToken = (token) => createHash("sha256").update(token).digest("hex");

export const forgotPassword = async (req, res, next) => {
  const email =
    typeof req.body?.email === "string" ? req.body?.email.trim().toLowerCase() : "";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return next(errorHandler(400, "Enter a valid email address"));
  }

  const token = randomBytes(32).toString("base64url");
  const url = getPasswordResetUrl(token);
  if (!url) {
    return next(errorHandler(503, "Password reset email is temporarily unavailable. Try again later."));
  }

  const now = Date.now();
  const passwordResetHash = hashResetToken(token);
  try {
    const user = await User.findOneAndUpdate(
      {
        email,
        status: { $ne: "disabled" },
        $or: [
          { passwordResetExpiresAt: { $exists: false } },
          {
            passwordResetExpiresAt: {
              $lte: new Date(now + RESET_LIFETIME_MS - RESET_COOLDOWN_MS),
            },
          },
        ],
      },
      {
        $set: {
          passwordResetHash,
          passwordResetExpiresAt: new Date(now + RESET_LIFETIME_MS),
        },
      },
      { projection: "email", returnDocument: "after", timestamps: false },
    );

    if (user) {
      // SMTP latency should not distinguish an existing account from a missing one.
      void sendPasswordResetEmail({ to: user.email, url, expiresInMinutes: RESET_MINUTES })
        .then(async (sent) => {
          if (sent) return;
          await User.updateOne(
            { _id: user._id, passwordResetHash },
            { $unset: { passwordResetHash: 1 } },
            { timestamps: false },
          );
        })
        .catch(() => console.error("Could not clear a failed password reset request"));
    }

    res.status(202).json({ message: RESET_REQUEST_MESSAGE });
  } catch (err) {
    next(err);
  }
};

export const resetPassword = async (req, res, next) => {
  const { token, password } = req.body ?? {};
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return next(errorHandler(400, INVALID_RESET_MESSAGE));
  }
  if (!validNewPassword(password)) return next(errorHandler(400, newPasswordMessage));

  const passwordResetHash = hashResetToken(token);
  const resetFilter = () => ({
    passwordResetHash,
    passwordResetExpiresAt: { $gt: new Date() },
    status: { $ne: "disabled" },
  });
  try {
    if (!(await User.exists(resetFilter()))) {
      return next(errorHandler(400, INVALID_RESET_MESSAGE));
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await User.updateOne(resetFilter(), {
      $set: { password: hashedPassword },
      $unset: { passwordResetHash: 1, passwordResetExpiresAt: 1 },
      $inc: { sessionVersion: 1 },
    });
    if (!result.matchedCount) {
      return next(errorHandler(400, INVALID_RESET_MESSAGE));
    }

    res
      .clearCookie("access_token", cookieOptions)
      .status(200)
      .json({ message: "Your password was reset. Sign in with your new password." });
  } catch (err) {
    next(err);
  }
};

export const signout = async (req, res, next) => {
  const token = req.cookies?.access_token;
  let session;
  try {
    if (token) session = readSession(token);
  } catch {
    // Missing, invalid, and expired sessions can still clear the local cookie.
  }

  try {
    if (session) {
      await RevokedSession.updateOne(
        { _id: sessionKey(token) },
        { $setOnInsert: { expiresAt: new Date(session.exp * 1000) } },
        { upsert: true },
      );
    }
    res.clearCookie("access_token", cookieOptions).status(200).json("User signed out");
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return next(errorHandler(404, "User not found"));
    }

    if (user.status === "disabled") {
      return next(errorHandler(403, "Your account has been disabled"));
    }

    res.status(200).json(toPublicUser(user));
  } catch (err) {
    next(err);
  }
};
