import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
import {
  activeSessionFilter, issueSession, newPasswordMessage, revokeAccountSessions, validNewPassword,
} from "../utils/sessions.js";
import { errorHandler } from "../error.js";
import { createRateLimit } from "../middleware/rateLimit.middleware.js";
import { accountResponse, isAccountEmail, normalizeAccountEmail } from "../utils/account.js";
import { isSupportedCurrency } from "../utils/listingConstants.js";
import { normalizeLanguages, normalizePhone } from "../utils/phone.js";

const limitCredentialConfirmation = createRateLimit({
  scope: "confirm-profile-credentials",
  windowMs: 15 * 60 * 1000,
  max: 10,
  key: (req) => req.user.id,
  message: "Too many password confirmation attempts. Try again later.",
});

export const updateUser = async (req, res, next) => {
  if (req.user.id !== req.params.userId) {
    return next(errorHandler(403, "You can only update your own profile"));
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return next(errorHandler(400, "Enter the profile fields to update"));
  }
  const hasField = (field) => Object.hasOwn(body, field);
  const textFields = ["username", "email", "preferredCurrency"];
  if (textFields.some((field) => hasField(field) && typeof body[field] !== "string")) {
    return next(errorHandler(400, "Username, email, and currency must be text"));
  }

  const username = body.username?.trim();
  const email = normalizeAccountEmail(body.email);
  const { password, currentPassword, phone, agencyName, languages } = body;
  const changingEmail = Boolean(email && email !== req.authUser.email);
  const changingPassword = password !== undefined && password !== "";
  const changingCredentials = changingEmail || changingPassword;
  const preferredCurrency = body.preferredCurrency?.trim().toUpperCase();

  if (changingPassword && !validNewPassword(password)) return next(errorHandler(400, newPasswordMessage));
  if (changingEmail && !isAccountEmail(email)) {
    return next(errorHandler(400, "Enter a valid email address"));
  }

  if (preferredCurrency && !isSupportedCurrency(preferredCurrency)) {
    return next(errorHandler(400, "Unsupported preferredCurrency"));
  }

  const updates = {};
  const revocation = changingCredentials ? revokeAccountSessions() : {};
  const unset = revocation.$unset || {};

  if (username) updates.username = username;
  if (changingEmail) updates.email = email;
  if (preferredCurrency) updates.preferredCurrency = preferredCurrency;

  if (hasField("phone")) {
    const normalizedPhone = phone == null || typeof phone === "string" ? normalizePhone(phone) : null;
    if (normalizedPhone === null) {
      return next(
        errorHandler(
          400,
          "Enter a valid international phone number, e.g. +923001234567",
        ),
      );
    }

    if (normalizedPhone) updates.phone = normalizedPhone;
    else unset.phone = "";
  }

  if (hasField("agencyName")) {
    if (agencyName != null && typeof agencyName !== "string") {
      return next(errorHandler(400, "Agency name must be text"));
    }
    const name = agencyName?.trim();
    if (name) updates.agencyName = name;
    else unset.agencyName = "";
  }

  if (hasField("languages")) {
    if (languages != null && typeof languages !== "string" &&
        !(Array.isArray(languages) && languages.every((item) => typeof item === "string"))) {
      return next(errorHandler(400, "Languages must be text or a list of names"));
    }
    updates.languages = normalizeLanguages(languages);
  }

  if (!changingPassword && Object.keys(updates).length === 0 && Object.keys(unset).length === 0) {
    return next(errorHandler(400, "Nothing to update"));
  }

  if (changingCredentials &&
      (typeof currentPassword !== "string" || !currentPassword || Buffer.byteLength(currentPassword) > 1024)) {
    return next(errorHandler(400, "Enter your current password to change your email or password"));
  }

  const changedSession = () => errorHandler(409, "Your session changed. Sign in and try again.");
  const saveProfile = async () => {
    try {
      const filter = activeSessionFilter(req.authUser);
      if (changingCredentials) {
        const current = await User.findOne(filter).select("+password");
        if (!current) return next(changedSession());
        if (!current.password || !(await bcrypt.compare(currentPassword, current.password))) {
          return next(errorHandler(403, "Current password is incorrect"));
        }
        filter.password = current.password;
        if (changingPassword) updates.password = await bcrypt.hash(password, 10);
      }

      const updatedUser = await User.findOneAndUpdate(
        filter,
        {
          ...revocation,
          $set: updates,
          ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
        },
        { returnDocument: "after", runValidators: true },
      ).select("+sessionVersion");

      if (!updatedUser) return next(changedSession());

      if (changingCredentials) issueSession(res, updatedUser, req.user.exp - req.user.iat > 7 * 24 * 60 * 60);
      res.status(200).json(accountResponse(updatedUser));
    } catch (err) {
      next(err);
    }
  };

  if (changingCredentials) return limitCredentialConfirmation(req, res, saveProfile);
  return saveProfile();
};
