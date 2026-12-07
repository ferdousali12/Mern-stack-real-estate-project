import { isValidObjectId } from "mongoose";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";

const MAX_SAVED_SEARCHES = 20;

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

export const getSavedSearches = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("savedSearches");
    if (!user) return next(errorHandler(401, "Your session is invalid"));
    res.status(200).json({ savedSearches: user.savedSearches || [] });
  } catch (err) {
    next(err);
  }
};

export const addSavedSearch = async (req, res, next) => {
  try {
    const label = normalizeText(req.body.label);
    const query = normalizeText(req.body.query);

    if (!label || !query) {
      return next(errorHandler(400, "A name and search link are required"));
    }

    if (!query.startsWith("/")) {
      return next(errorHandler(400, "Search link must be a site path"));
    }

    const user = await User.findById(req.user.id).select("savedSearches");
    if (!user) return next(errorHandler(401, "Your session is invalid"));

    if (user.savedSearches.some((item) => item.query === query)) {
      return next(errorHandler(409, "You already saved this search"));
    }

    if (user.savedSearches.length >= MAX_SAVED_SEARCHES) {
      return next(
        errorHandler(
          400,
          `You can keep up to ${MAX_SAVED_SEARCHES} saved searches. Remove one first.`,
        ),
      );
    }

    user.savedSearches.unshift({ label: label.slice(0, 160), query });
    await user.save();

    res.status(201).json(user.savedSearches[0]);
  } catch (err) {
    next(err);
  }
};

export const deleteSavedSearch = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Saved search not found"));
    }

    const user = await User.findById(req.user.id).select("savedSearches");
    if (!user) return next(errorHandler(401, "Your session is invalid"));

    const before = user.savedSearches.length;
    user.savedSearches = user.savedSearches.filter(
      (item) => String(item._id) !== String(req.params.id),
    );

    if (user.savedSearches.length === before) {
      return next(errorHandler(404, "Saved search not found"));
    }

    await user.save();
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};
