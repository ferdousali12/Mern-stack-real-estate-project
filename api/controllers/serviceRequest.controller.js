import { isValidObjectId } from "mongoose";
import ServiceRequest from "../model/serviceRequest.model.js";
import Quote from "../model/quote.model.js";
import Review from "../model/review.model.js";
import Tenancy from "../model/tenancy.model.js";
import { SERVICE_CATEGORIES } from "../model/providerProfile.model.js";
import { errorHandler } from "../error.js";
import { getProviderProfile, toId } from "../utils/access.js";
import { refreshProviderRating } from "./provider.controller.js";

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

const publicQuote = (quote) => ({
  _id: quote._id,
  amount: quote.amount,
  currency: quote.currency,
  message: quote.message,
  status: quote.status,
  createdAt: quote.createdAt,
  provider: quote.providerRef,
});

export const createServiceRequest = async (req, res, next) => {
  try {
    const category = normalizeText(req.body.category).toLowerCase();
    if (!SERVICE_CATEGORIES.includes(category)) {
      return next(errorHandler(400, "Choose a service category"));
    }

    const title = normalizeText(req.body.title);
    const description = normalizeText(req.body.description);
    if (!title || !description) {
      return next(errorHandler(400, "Title and description are required"));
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
      city: normalizeText(req.body.city) || undefined,
      address: normalizeText(req.body.address) || undefined,
      preferredDate: req.body.preferredDate
        ? new Date(req.body.preferredDate)
        : undefined,
      photos: normalizePhotos(req.body.photos),
    });

    res.status(201).json(request);
  } catch (err) {
    next(err);
  }
};

export const getMyServiceRequests = async (req, res, next) => {
  try {
    const requests = await ServiceRequest.find({
      requesterRef: req.user.id,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("tenancyRef", "unitLabel rentAmount currency dueDay")
      .populate("listingRef", "name address location");

    const quotes = await Quote.find({
      serviceRequestRef: { $in: requests.map((request) => request._id) },
      status: { $in: ["pending", "accepted"] },
    })
      .populate("providerRef", "username")
      .select("serviceRequestRef providerRef amount currency message status");

    const quoteMap = new Map();
    for (const quote of quotes) {
      const key = toId(quote.serviceRequestRef);
      if (!quoteMap.has(key)) quoteMap.set(key, []);
      quoteMap.get(key).push(publicQuote(quote));
    }

    res.status(200).json({
      requests: requests.map((request) => ({
        ...request.toObject(),
        quotes: quoteMap.get(toId(request._id)) || [],
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const getServiceRequest = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Request not found"));
    }

    const request = await ServiceRequest.findById(req.params.id)
      .populate("tenancyRef", "unitLabel rentAmount currency dueDay")
      .populate("listingRef", "name address location")
      .populate("requesterRef", "username phone")
      .populate("assignedProviderRef", "username phone");

    if (!request) return next(errorHandler(404, "Request not found"));

    const isRequester = toId(request.requesterRef?._id) === toId(req.user.id);
    const isAssigned =
      toId(request.assignedProviderRef?._id) === toId(req.user.id);
    const isAdmin = req.authUser?.role === "admin";

    const myQuote = await Quote.findOne({
      serviceRequestRef: request._id,
      providerRef: req.user.id,
    });

    if (!isRequester && !isAssigned && !isAdmin && !myQuote) {
      return next(errorHandler(403, "You cannot view this request"));
    }

    const quotes = isRequester || isAdmin
      ? await Quote.find({ serviceRequestRef: request._id })
          .populate("providerRef", "username")
          .select("providerRef amount currency message status createdAt")
      : myQuote
        ? [myQuote]
        : [];

    const payload = request.toObject();

    // Before a provider is hired, only the requester sees the exact address.
    if (!isRequester && !isAssigned && !isAdmin) {
      delete payload.address;
      delete payload.requesterRef;
    }

    res.status(200).json({
      ...payload,
      quotes: quotes.map(publicQuote),
    });
  } catch (err) {
    next(err);
  }
};

export const updateServiceRequestStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Request not found"));
    }

    const status = normalizeText(req.body.status).toLowerCase();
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

    if (status === "cancelled") {
      if (!isRequester && !isAdmin) {
        return next(errorHandler(403, "Only the requester can cancel"));
      }
      if (["done", "cancelled"].includes(request.status)) {
        return next(errorHandler(400, "This request is already closed"));
      }
      request.status = "cancelled";
    }

    if (status === "done") {
      if (!isAssigned && !isAdmin) {
        return next(
          errorHandler(403, "Only the assigned provider can mark it done"),
        );
      }
      if (request.status !== "accepted") {
        return next(errorHandler(400, "Accept a quote before marking it done"));
      }
      request.status = "done";
    }

    await request.save();
    res.status(200).json(request);
  } catch (err) {
    next(err);
  }
};

export const acceptQuote = async (req, res, next) => {
  try {
    if (
      !isValidObjectId(req.params.id) ||
      !isValidObjectId(req.params.quoteId)
    ) {
      return next(errorHandler(404, "Quote not found"));
    }

    const request = await ServiceRequest.findById(req.params.id);
    if (!request) return next(errorHandler(404, "Request not found"));

    const isRequester = toId(request.requesterRef) === toId(req.user.id);
    if (!isRequester && req.authUser?.role !== "admin") {
      return next(errorHandler(403, "Only the requester can accept a quote"));
    }

    if (!["open", "quoted"].includes(request.status)) {
      return next(errorHandler(400, "This request already has a provider"));
    }

    const quote = await Quote.findOne({
      _id: req.params.quoteId,
      serviceRequestRef: request._id,
    });

    if (!quote) return next(errorHandler(404, "Quote not found"));
    if (quote.status !== "pending") {
      return next(errorHandler(400, "This quote is no longer available"));
    }

    quote.status = "accepted";
    await quote.save();

    await Quote.updateMany(
      {
        serviceRequestRef: request._id,
        _id: { $ne: quote._id },
        status: "pending",
      },
      { $set: { status: "declined" } },
    );

    request.status = "accepted";
    request.assignedProviderRef = quote.providerRef;
    await request.save();

    res.status(200).json({ request, quote });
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

    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return next(errorHandler(400, "Rating must be between 1 and 5"));
    }

    const existing = await Review.findOne({
      serviceRequestRef: request._id,
    });
    if (existing) return next(errorHandler(409, "This job already has a review"));

    const review = await Review.create({
      serviceRequestRef: request._id,
      authorRef: req.user.id,
      providerRef: request.assignedProviderRef,
      rating,
      comment: normalizeText(req.body.comment),
    });

    await refreshProviderRating(request.assignedProviderRef);

    res.status(201).json(review);
  } catch (err) {
    if (err.code === 11000) {
      return next(errorHandler(409, "This job already has a review"));
    }
    next(err);
  }
};
