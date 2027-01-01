import crypto from "node:crypto";

export const INVITE_TTL_DAYS = 7;

export const createInviteToken = () => crypto.randomBytes(24).toString("hex");

export const inviteExpiry = () =>
  new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
