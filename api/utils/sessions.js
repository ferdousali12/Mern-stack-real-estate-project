import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

export const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
};
const rememberMs = 30 * 24 * 60 * 60 * 1000;

export function issueSession(res, user, remember = false) {
  const token = jwt.sign({ id: user._id, sv: user.sessionVersion ?? 0 }, process.env.JWT_SECRET, {
    algorithm: "HS256", jwtid: randomUUID(), expiresIn: remember ? "30d" : "7d",
  });
  return res.cookie("access_token", token, remember ? { ...cookieOptions, maxAge: rememberMs } : cookieOptions);
}

export function readSession(token) {
  const session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  if (typeof session?.id !== "string" || !/^[a-f\d]{24}$/i.test(session.id) || !Number.isFinite(session.exp)) {
    throw new Error("Invalid session");
  }
  return session;
}

export const sessionKey = (token) => createHash("sha256").update(token).digest("hex");

export function activeSessionFilter(user) {
  const filter = { _id: user._id, status: { $ne: "disabled" } };
  const version = user.sessionVersion ?? 0;
  // Accounts created before session versioning may still lack the field.
  if (version === 0) {
    filter.$or = [{ sessionVersion: 0 }, { sessionVersion: { $exists: false } }];
  } else {
    filter.sessionVersion = version;
  }
  return filter;
}

export const revokeAccountSessions = () => ({
  $unset: { passwordResetHash: 1, passwordResetExpiresAt: 1 },
  $inc: { sessionVersion: 1 },
});

export const validNewPassword = (value) =>
  typeof value === "string" && value.length >= 6 && Buffer.byteLength(value) <= 72;
export const newPasswordMessage = "Use at least 6 characters and at most 72 bytes for your password";
