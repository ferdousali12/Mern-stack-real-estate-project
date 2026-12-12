import { isValidObjectId, Types } from "mongoose";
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
    const label = normalizeText(req.body?.label);
    const query = normalizeText(req.body?.query);

    if (!label || !query) {
      return next(errorHandler(400, "A name and search link are required"));
    }

    if (!/^\/(?:\?[^#\r\n]*)?$/.test(query)) {
      return next(errorHandler(400, "Search link must open the property search page"));
    }

    const savedSearch = {
      _id: new Types.ObjectId(),
      label: label.slice(0, 160),
      query,
      createdAt: new Date(),
    };
    const result = await User.updateOne(
      {
        _id: req.user.id,
        "savedSearches.query": { $ne: query },
        [`savedSearches.${MAX_SAVED_SEARCHES - 1}`]: { $exists: false },
      },
      { $push: { savedSearches: { $each: [savedSearch], $position: 0 } } },
    );
    if (result.matchedCount) {
      return res.status(201).json(savedSearch);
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

    return next(errorHandler(409, "Saved searches changed. Try saving again."));
  } catch (err) {
    next(err);
  }
};

export const deleteSavedSearch = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Saved search not found"));
    }

    const result = await User.updateOne(
      { _id: req.user.id, "savedSearches._id": req.params.id },
      { $pull: { savedSearches: { _id: req.params.id } } },
    );

    if (!result.matchedCount) {
      return next(errorHandler(404, "Saved search not found"));
    }

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};
