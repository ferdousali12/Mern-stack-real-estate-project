import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
import { issueSession, validNewPassword, newPasswordMessage } from "../utils/sessions.js";
import { errorHandler } from "../error.js";
import { isSupportedCurrency } from "../utils/listingConstants.js";
import { normalizeLanguages, normalizePhone } from "../utils/phone.js";

export const updateUser = async (req, res, next) => {
  if (req.user.id !== req.params.userId) {
    return next(errorHandler(403, "You can only update your own profile"));
  }

  const hasField = (field) =>
    Object.prototype.hasOwnProperty.call(req.body, field);

  const username =
    typeof req.body.username === "string" ? req.body.username.trim() : "";
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const { password, currentPassword } = req.body;
  const changingEmail = Boolean(email && email !== req.authUser.email);
  const changingPassword = password !== undefined && password !== "";
  const changingCredentials = changingEmail || changingPassword;
  const preferredCurrency =
    typeof req.body.preferredCurrency === "string"
      ? req.body.preferredCurrency.trim().toUpperCase()
      : "";

  const hasPhone = hasField("phone");
  const hasAgency = hasField("agencyName");
  const hasLanguages = hasField("languages");

  if (
    !username &&
    !email &&
    !password &&
    !preferredCurrency &&
    !hasPhone &&
    !hasAgency &&
    !hasLanguages
  ) {
    return next(errorHandler(400, "Nothing to update"));
  }

  if (changingPassword && !validNewPassword(password)) return next(errorHandler(400, newPasswordMessage));
  if (changingEmail && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return next(errorHandler(400, "Enter a valid email address"));
  }

  if (preferredCurrency && !isSupportedCurrency(preferredCurrency)) {
    return next(errorHandler(400, "Unsupported preferredCurrency"));
  }

  const updates = {};
  const unset = {};

  if (username) updates.username = username;
  if (changingEmail) updates.email = email;
  if (preferredCurrency) updates.preferredCurrency = preferredCurrency;

  if (changingCredentials) {
    unset.passwordResetHash = 1;
    unset.passwordResetExpiresAt = 1;
  }

  if (hasPhone) {
    const normalizedPhone = normalizePhone(req.body.phone);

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

  if (hasAgency) {
    const agencyName =
      typeof req.body.agencyName === "string"
        ? req.body.agencyName.trim()
        : "";

    if (agencyName) updates.agencyName = agencyName;
    else unset.agencyName = "";
  }

  if (hasLanguages) {
    const languages = normalizeLanguages(req.body.languages);
    if (languages.length > 0) updates.languages = languages;
    else updates.languages = [];
  }

  if (!changingPassword && Object.keys(updates).length === 0 && Object.keys(unset).length === 0) {
    return next(errorHandler(400, "Nothing to update"));
  }

  try {
    const filter = { _id: req.authUser._id };
    if (changingCredentials) {
      if (typeof currentPassword !== "string" || !currentPassword || Buffer.byteLength(currentPassword) > 1024) {
        return next(errorHandler(400, "Enter your current password to change your email or password"));
      }
      const current = await User.findById(req.authUser._id).select("password +sessionVersion");
      if (!current || !(await bcrypt.compare(currentPassword, current.password))) {
        return next(errorHandler(403, "Current password is incorrect"));
      }
      const version = req.authUser.sessionVersion ?? 0;
      filter.password = current.password;
      filter.status = { $ne: "disabled" };
      if (version === 0) filter.$or = [{ sessionVersion: 0 }, { sessionVersion: { $exists: false } }];
      else filter.sessionVersion = version;
      if (changingPassword) updates.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await User.findOneAndUpdate(
      filter,
      {
        $set: updates,
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
        ...(changingCredentials ? { $inc: { sessionVersion: 1 } } : {}),
      },
      { returnDocument: "after", runValidators: true },
    ).select("-password +sessionVersion");

    if (!updatedUser) {
      return next(errorHandler(changingCredentials ? 409 : 404,
        changingCredentials ? "Your session changed. Sign in and try again." : "User not found"));
    }

    if (changingCredentials) issueSession(res, updatedUser, req.user.exp - req.user.iat > 7 * 24 * 60 * 60);
    const { sessionVersion: _, ...publicUser } = updatedUser.toObject();
    res.status(200).json(publicUser);
  } catch (err) {
    next(err);
  }
};
