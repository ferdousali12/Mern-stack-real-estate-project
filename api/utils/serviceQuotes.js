import { Types } from "mongoose";
import Quote from "../model/quote.model.js";
import ServiceRequest from "../model/serviceRequest.model.js";
import { toId } from "./access.js";

export const OPEN_REQUEST_STATUSES = ["open", "quoted"];

export const quotesByRequest = async (requests) => {
  const lookup = new Map(requests.map((request) => [toId(request._id), request.quotes ?? []]));
  const legacyIds = requests.filter((request) => !request.quotes).map((request) => request._id);
  if (legacyIds.length) {
    const quotes = await Quote.find({ serviceRequestRef: { $in: legacyIds } }).select("-__v").lean();
    for (const quote of quotes) lookup.get(toId(quote.serviceRequestRef)).push(quote);
  }
  return lookup;
};

export const initializeRequestQuotes = async (request) => {
  if (request.quotes) return;
  const lookup = await quotesByRequest([request]);
  const quotes = lookup.get(toId(request._id)).map(({ serviceRequestRef: _, ...quote }) => quote);
  // Keep the original quote timestamps so older offers retain their review versions.
  await ServiceRequest.collection.updateOne(
    { _id: request._id, quotes: { $exists: false } },
    { $set: { quotes } },
  );
};

export const findProviderQuotes = async (userId, pendingCount = false) => {
  const providerRef = new Types.ObjectId(userId);
  const stages = [
    { $match: { $or: [{ "quotes.providerRef": providerRef }, { quotes: { $exists: false } }] } },
    {
      $lookup: {
        from: Quote.collection.name,
        localField: "_id",
        foreignField: "serviceRequestRef",
        pipeline: [{ $match: { providerRef } }],
        as: "legacyQuotes",
      },
    },
    { $set: { quotes: { $ifNull: ["$quotes", "$legacyQuotes"] } } },
    { $unwind: "$quotes" },
    { $match: { "quotes.providerRef": providerRef } },
  ];
  if (pendingCount) {
    const [result] = await ServiceRequest.aggregate([...stages, { $match: { "quotes.status": "pending" } }, { $count: "total" }]);
    return result?.total || 0;
  }
  return ServiceRequest.aggregate([
    ...stages,
    { $sort: { "quotes.createdAt": -1, "quotes._id": -1 } },
    { $limit: 50 },
    { $replaceWith: { $mergeObjects: ["$quotes", {
      serviceRequestRef: { _id: "$_id", title: "$title", category: "$category", status: "$status", city: "$city", createdAt: "$createdAt" },
    }] } },
  ]);
};
