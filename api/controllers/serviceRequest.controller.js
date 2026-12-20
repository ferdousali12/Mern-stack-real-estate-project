import { isValidObjectId, Types } from "mongoose";
import ServiceRequest from "../model/serviceRequest.model.js";
import User from "../model/user.model.js";
import Review from "../model/review.model.js";
import Tenancy from "../model/tenancy.model.js";
import ProviderProfile, { SERVICE_CATEGORIES } from "../model/providerProfile.model.js";
import { errorHandler } from "../error.js";
import { getProviderProfile, toId } from "../utils/access.js";
import { refreshProviderRating } from "./provider.controller.js";
import { exactAreaPatterns, providerCoversRequest } from "../utils/serviceCoverage.js";
import { initializeRequestQuotes, OPEN_REQUEST_STATUSES, quotesByRequest } from "../utils/serviceQuotes.js";

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const normalizePhotos = (value) => {
  const source = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  return source.map((item) => normalizeText(item)).filter(Boolean).slice(0, 8);
};


const describeQuotes = async (quotes, requestForQuote) => {
  const ids = quotes.map((quote) => quote.providerRef);
  const [accounts, profiles] = await Promise.all([
    User.find({ _id: { $in: ids } }).select("username role status").lean(),
    ProviderProfile.find({ userRef: { $in: ids } }).select("userRef businessName approvalStatus categories serviceAreas neighborhoods").lean(),
  ]);
  const accountById = new Map(accounts.map((account) => [toId(account._id), account]));
  const profileById = new Map(profiles.map((profile) => [toId(profile.userRef), profile]));
  return quotes.map((quote) => {
    const account = accountById.get(toId(quote.providerRef));
    const profile = profileById.get(toId(quote.providerRef));
    return {
      _id: quote._id, amount: quote.amount, currency: quote.currency, message: quote.message,
      status: quote.status, createdAt: quote.createdAt, updatedAt: quote.updatedAt,
      provider: account && { _id: account._id, username: account.username, businessName: profile?.businessName },
      available: quote.status === "pending" && account?.role === "provider" &&
        account.status !== "disabled" && profile?.approvalStatus === "approved" &&
        providerCoversRequest(profile, requestForQuote(quote)),
    };
  });
};

export const createServiceRequest = async (req, res, next) => {
  try {
    const category = normalizeText(req.body?.category).toLowerCase();
    if (!SERVICE_CATEGORIES.includes(category)) {
      return next(errorHandler(400, "Choose a service category"));
    }

    const title = normalizeText(req.body.title);
    const description = normalizeText(req.body.description);
    if (!title || !description) {
      return next(errorHandler(400, "Title and description are required"));
    }

    if (title.length > 160 || description.length > 4000 || normalizeText(req.body.address).length > 400) {
      return next(errorHandler(400, "Use up to 160 characters for the title, 4,000 for the description, and 400 for the address"));
    }
    const city = normalizeText(req.body.city);
    const neighborhood = normalizeText(req.body.neighborhood);
    if (city.length > 120 || neighborhood.length > 100 || (neighborhood && !city) ||
        (req.body.neighborhood != null && typeof req.body.neighborhood !== "string")) {
      return next(errorHandler(400, "Enter a city and a neighborhood name of up to 100 characters"));
    }
    const preferredDate = req.body.preferredDate ? new Date(req.body.preferredDate) : undefined;
    if (preferredDate && Number.isNaN(preferredDate.getTime())) {
      return next(errorHandler(400, "Enter a valid preferred date"));
    }

    let tenancy = null;
    if (req.body.tenancyId) {
      if (!isValidObjectId(req.body.tenancyId)) {
        return next(errorHandler(400, "Invalid tenancy"));
      }
      tenancy = await Tenancy.findById(req.body.tenancyId);
      if (!tenancy) return next(errorHandler(404, "Tenancy not found"));
      const allowed =
        req.authUser.role === "admin" ||
        toId(tenancy.tenantRef) === toId(req.user.id) ||
        toId(tenancy.ownerRef) === toId(req.user.id);
      if (!allowed) {
        return next(errorHandler(403, "You cannot use this tenancy"));
      }
    }

    const urgency = ["low", "medium", "high"].includes(
      normalizeText(req.body.urgency).toLowerCase(),
    )
      ? normalizeText(req.body.urgency).toLowerCase()
      : "medium";

    const request = await ServiceRequest.create({
      requesterRef: req.user.id,
      tenancyRef: tenancy?._id,
      listingRef: tenancy?.listingRef || undefined,
      category,
      title,
      description,
      urgency,
      city: city || undefined,
      neighborhood: neighborhood || undefined,
      address: normalizeText(req.body.address) || undefined,
      preferredDate,
      quotes: [],
      photos: normalizePhotos(req.body.photos),
    });

    res.status(201).json(request);
  } catch (err) {
    next(err);
  }
};


export const getMyServiceRequests = async (req, res, next) => {
  try {
    const scope = { requesterRef: req.user.id };
    const withDetails = (query) => query.select("+quotes")
      .populate("tenancyRef", "unitLabel rentAmount currency dueDay")
      .populate("listingRef", "name address location")
      .populate("assignedProviderRef", "username")
      .lean();
    const requests = await withDetails(ServiceRequest.find(scope).sort({ createdAt: -1 }).limit(50));
    const targetId = req.query.requestId;
    if (typeof targetId === "string" && isValidObjectId(targetId) &&
        !requests.some((request) => toId(request._id) === targetId)) {
      const target = await withDetails(ServiceRequest.findOne({ ...scope, _id: targetId }));
      if (target) requests.unshift(target);
    }
    const openRequests = requests.filter((request) => OPEN_REQUEST_STATUSES.includes(request.status));
    const categories = [...new Set(openRequests.map((request) => request.category))];
    const cities = [...new Set(openRequests.map((request) => request.city).filter(Boolean))];
    const cityQuery = openRequests.every((request) => request.city)
      ? { serviceAreas: { $in: exactAreaPatterns(cities) } }
      : {};
    const [lookup, reviews, providers] = await Promise.all([
      quotesByRequest(requests),
      Review.find({
        authorRef: req.user.id,
        serviceRequestRef: { $in: requests.filter((request) => request.status === "done").map((request) => request._id) },
      }).select("serviceRequestRef rating comment createdAt").lean(),
      categories.length ? ProviderProfile.find({
        approvalStatus: "approved", categories: { $in: categories }, userRef: { $ne: req.user.id }, ...cityQuery,
      }).select("userRef categories serviceAreas neighborhoods")
        .populate({ path: "userRef", select: "_id", match: { role: "provider", status: { $ne: "disabled" } } })
        .lean() : [],
    ]);
    const reviewByRequest = new Map(reviews.map((review) => [toId(review.serviceRequestRef), review]));
    const requestByQuote = new Map();
    const visibleQuotes = requests.flatMap((request) => lookup.get(toId(request._id))
      .filter((quote) => quote.status !== "declined")
      .map((quote) => {
        requestByQuote.set(toId(quote._id), request);
        return quote;
      }));
    const described = new Map((await describeQuotes(visibleQuotes, (quote) =>
      requestByQuote.get(toId(quote._id)))).map((quote) => [toId(quote._id), quote]));
    res.status(200).json({ requests: requests.map((request) => ({
      ...request,
      review: reviewByRequest.get(toId(request._id)) || null,
      ...(OPEN_REQUEST_STATUSES.includes(request.status) && {
        hasMatchingProvider: providers.some((profile) => profile.userRef && providerCoversRequest(profile, request)),
      }),
      quotes: lookup.get(toId(request._id)).map((quote) => described.get(toId(quote._id))).filter(Boolean),
    })) });
  } catch (err) {
    next(err);
  }
};

export const getServiceRequest = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(errorHandler(404, "Request not found"));
    const request = await ServiceRequest.findById(req.params.id).select("+quotes")
      .populate("tenancyRef", "unitLabel rentAmount currency dueDay")
      .populate("listingRef", "name address location")
      .populate("requesterRef", "username phone")
      .populate("assignedProviderRef", "username phone").lean();
    if (!request) return next(errorHandler(404, "Request not found"));

    const requester = toId(request.requesterRef?._id) === req.user.id;
    const assigned = toId(request.assignedProviderRef?._id) === req.user.id;
    const admin = req.authUser.role === "admin";
    const lookup = await quotesByRequest([request]);
    const quotes = lookup.get(toId(request._id));
    const ownQuotes = quotes.filter((quote) => toId(quote.providerRef) === req.user.id);
    if (!requester && !assigned && !admin && !ownQuotes.length) {
      return next(errorHandler(403, "You cannot view this request"));
    }
    if (!requester && !assigned && !admin) {
      delete request.address;
      delete request.requesterRef;
      delete request.tenancyRef;
      delete request.listingRef;
      delete request.assignedProviderRef;
    }
    const review = request.status === "done" && (requester || assigned || admin)
      ? await Review.findOne({ serviceRequestRef: request._id }).select("rating comment createdAt").lean()
      : undefined;
    res.status(200).json({ ...request, review, quotes: await describeQuotes(requester || admin ? quotes : ownQuotes, () => request) });
  } catch (err) {
    next(err);
  }
};

export const updateServiceRequestStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Request not found"));
    }

    const status = normalizeText(req.body?.status).toLowerCase();
    if (!["cancelled", "done"].includes(status)) {
      return next(errorHandler(400, "Status must be cancelled or done"));
    }

    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return next(errorHandler(404, "Request not found"));

    const isRequester = toId(request.requesterRef) === toId(req.user.id);
    const isAssigned =
      toId(request.assignedProviderRef) === toId(req.user.id);
    const isAdmin = req.authUser?.role === "admin";

    if (!isRequester && !isAssigned && !isAdmin) {
      return next(errorHandler(403, "You cannot update this request"));
    }

    const previousStatus = request.status;
    if (status === "cancelled") {
      if (!isRequester && !isAdmin) {
        return next(errorHandler(403, "Only the requester can cancel"));
      }
      if (["done", "cancelled"].includes(request.status)) {
        return next(errorHandler(400, "This request is already closed"));
      }
    }

    if (status === "done") {
      if ((!isAssigned || req.authUser.role !== "provider") && !isAdmin) {
        return next(
          errorHandler(403, "Only the assigned provider can mark it done"),
        );
      }
      if (request.status === "done") return res.status(200).json(request);
      if (request.status !== "accepted") {
        return next(errorHandler(400, "Accept a quote before marking it done"));
      }
    }

    const updated = await ServiceRequest.findOneAndUpdate(
      { _id: request._id, status: previousStatus },
      { $set: { status, ...(status === "done" && { completedAt: new Date() }) } },
      { returnDocument: "after" },
    );
    if (!updated) return next(errorHandler(409, "The request changed. Refresh and try again"));
    res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
};


export const acceptQuote = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.quoteId)) {
      return next(errorHandler(404, "Quote not found"));
    }
    const request = await ServiceRequest.findById(req.params.id).select("+quotes");
    if (!request) return next(errorHandler(404, "Request not found"));
    if (toId(request.requesterRef) !== req.user.id && req.authUser.role !== "admin") {
      return next(errorHandler(403, "Only the requester can accept a quote"));
    }
    if (!OPEN_REQUEST_STATUSES.includes(request.status)) {
      return next(errorHandler(409, "This request already has a provider or is closed"));
    }

    const quoteId = new Types.ObjectId(req.params.quoteId);
    const lookup = await quotesByRequest([request]);
    const quote = lookup.get(toId(request._id)).find((item) => toId(item._id) === String(quoteId));
    if (!quote || quote.status !== "pending") {
      return next(errorHandler(409, "This quote is no longer available"));
    }
    if (req.body?.reviewedUpdatedAt && req.body.reviewedUpdatedAt !== quote.updatedAt?.toISOString()) {
      return next(errorHandler(409, "This quote changed. Review the latest amount before accepting"));
    }
    const [provider, profile] = await Promise.all([
      User.exists({ _id: quote.providerRef, role: "provider", status: { $ne: "disabled" } }),
      getProviderProfile(quote.providerRef),
    ]);
    if (!provider || profile?.approvalStatus !== "approved") {
      return next(errorHandler(409, "This provider is not currently approved"));
    }
    if (!providerCoversRequest(profile, request)) {
      return next(errorHandler(409, "This provider no longer covers the request category or area"));
    }
    await initializeRequestQuotes(request);

    // Selection and all quote decisions are committed in one MongoDB document.
    const updated = await ServiceRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: { $in: OPEN_REQUEST_STATUSES },
        quotes: { $elemMatch: {
          _id: quoteId, status: "pending", amount: quote.amount,
          currency: quote.currency, message: quote.message ?? { $exists: false },
          updatedAt: quote.updatedAt ?? { $exists: false },
        } },
      },
      [{ $set: {
        status: "accepted",
        assignedProviderRef: quote.providerRef,
        quoteAcceptedAt: "$$NOW",
        quotes: { $map: {
          input: "$quotes", as: "quote", in: {
            $mergeObjects: ["$$quote", {
              status: { $switch: { branches: [
                { case: { $eq: ["$$quote._id", quoteId] }, then: "accepted" },
                { case: { $eq: ["$$quote.status", "pending"] }, then: "declined" },
              ], default: "$$quote.status" } },
            }],
          },
        } },
      } }],
      { returnDocument: "after", updatePipeline: true },
    ).select("+quotes").lean();
    if (!updated) return next(errorHandler(409, "This request or quote changed. Refresh before trying again"));
    const { quotes, ...acceptedRequest } = updated;
    const acceptedQuote = quotes.find((item) => toId(item._id) === String(quoteId));
    res.status(200).json({ request: acceptedRequest, quote: { ...acceptedQuote, serviceRequestRef: request._id } });
  } catch (err) {
    next(err);
  }
};

export const createReview = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Request not found"));
    }

    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return next(errorHandler(404, "Request not found"));

    if (toId(request.requesterRef) !== toId(req.user.id)) {
      return next(errorHandler(403, "Only the requester can leave a review"));
    }

    if (request.status !== "done") {
      return next(errorHandler(400, "Reviews open after the job is done"));
    }

    if (!request.assignedProviderRef) {
      return next(errorHandler(400, "This request has no assigned provider"));
    }

    const inputRating = req.body?.rating;
    const rating = typeof inputRating === "string" || typeof inputRating === "number" ? Number(inputRating) : NaN;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return next(errorHandler(400, "Rating must be between 1 and 5"));
    }
    const comment = normalizeText(req.body?.comment);
    if (comment.length > 2000) return next(errorHandler(400, "Use up to 2,000 characters for the review"));

    const existing = await Review.findOne({
      serviceRequestRef: request._id,
    });
    if (existing) return next(errorHandler(409, "This job already has a review"));

    const review = await Review.create({
      serviceRequestRef: request._id,
      authorRef: req.user.id,
      providerRef: request.assignedProviderRef,
      rating,
      comment,
    });

    // The review is already saved. A ranking-cache failure must not report a failed submission.
    await refreshProviderRating(request.assignedProviderRef).catch(() => {
      console.error("Could not refresh the provider rating cache");
    });

    res.status(201).json(review);
  } catch (err) {
    if (err.code === 11000) {
      return next(errorHandler(409, "This job already has a review"));
    }
    next(err);
  }
};
