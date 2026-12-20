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
export const validNewPassword = (value) =>
  typeof value === "string" && value.length >= 6 && Buffer.byteLength(value) <= 72;
export const newPasswordMessage = "Use at least 6 characters and at most 72 bytes for your password";
