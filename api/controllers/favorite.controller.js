import { isValidObjectId } from "mongoose";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";

const loadUser = async (req) => {
  if (!req.user?.id) return null;
  const user = await User.findById(req.user.id).select("favorites");
  return user || null;
};

export const getFavorites = async (req, res, next) => {
  try {
    const user = await loadUser(req);

    if (!user) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const ids = (user.favorites || []).map((id) => String(id));

    if (ids.length === 0) {
      return res.status(200).json({ ids: [], listings: [] });
    }

    const listings = await Listing.find({ _id: { $in: ids } }).sort({
      createdAt: -1,
    });

    // Preserve the most recently saved order.
    const order = new Map(ids.map((id, index) => [id, index]));
    listings.sort(
      (a, b) =>
        (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0),
    );

    res.status(200).json({
      ids,
      listings,
    });
  } catch (err) {
    next(err);
  }
};

export const toggleFavorite = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Listing not found"));
    }

    const user = await loadUser(req);
    if (!user) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const listing = await Listing.findById(req.params.id).select(
      "_id userRef favoriteCount",
    );

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    const existingIndex = (user.favorites || []).findIndex(
      (id) => String(id) === String(listing._id),
    );

    let updatedUser;

    if (existingIndex >= 0) {
      // Remove with a filter so concurrent clicks cannot double-decrement.
      updatedUser = await User.findOneAndUpdate(
        { _id: user._id, favorites: listing._id },
        { $pull: { favorites: listing._id } },
        { new: true },
      );
      if (updatedUser) {
        await Listing.updateOne(
          { _id: listing._id, favoriteCount: { $gt: 0 } },
          { $inc: { favoriteCount: -1 } },
        );
      }
    } else {
      updatedUser = await User.findOneAndUpdate(
        { _id: user._id, favorites: { $ne: listing._id } },
        { $push: { favorites: listing._id } },
        { new: true },
      );
      if (updatedUser) {
        await Listing.updateOne(
          { _id: listing._id },
          { $inc: { favoriteCount: 1 } },
        );
      }
    }

    const [freshListing, freshUser] = await Promise.all([
      Listing.findById(listing._id).select("favoriteCount"),
      User.findById(user._id).select("favorites"),
    ]);

    const currentIds = (freshUser?.favorites || []).map(String);

    res.status(200).json({
      success: true,
      favorited: currentIds.includes(String(listing._id)),
      favoriteCount: freshListing?.favoriteCount ?? 0,
      ids: currentIds,
    });
  } catch (err) {
    next(err);
  }
};
