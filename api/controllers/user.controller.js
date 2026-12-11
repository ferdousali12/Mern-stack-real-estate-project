import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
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
  const { password } = req.body;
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

  if (password && password.length < 6) {
    return next(errorHandler(400, "Password must be at least 6 characters"));
  }

  if (preferredCurrency && !isSupportedCurrency(preferredCurrency)) {
    return next(errorHandler(400, "Unsupported preferredCurrency"));
  }

  const updates = {};
  const unset = {};

  if (username) updates.username = username;
  if (email) updates.email = email;
  if (password) updates.password = bcrypt.hashSync(password, 10);
  if (preferredCurrency) updates.preferredCurrency = preferredCurrency;

  if (email || password) {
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

  if (Object.keys(updates).length === 0 && Object.keys(unset).length === 0) {
    return next(errorHandler(400, "Nothing to update"));
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.params.userId,
      {
        $set: updates,
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
      },
      { new: true, runValidators: true },
    ).select("-password");

    if (!updatedUser) {
      return next(errorHandler(404, "User not found"));
    }

    res.status(200).json(updatedUser);
  } catch (err) {
    next(err);
  }
};
