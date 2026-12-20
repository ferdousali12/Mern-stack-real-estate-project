import { isValidObjectId, Types } from "mongoose";
import ProviderProfile, {
  SERVICE_CATEGORIES,
} from "../model/providerProfile.model.js";
import ServiceRequest from "../model/serviceRequest.model.js";
import Quote from "../model/quote.model.js";
import Review from "../model/review.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { getProviderProfile, toId } from "../utils/access.js";
import { normalizePhone } from "../utils/phone.js";
import { providerCoversRequest, requestCoverageQuery } from "../utils/serviceCoverage.js";
import { isSupportedCurrency } from "../utils/listingConstants.js";
import { findProviderQuotes, initializeRequestQuotes, OPEN_REQUEST_STATUSES, quotesByRequest } from "../utils/serviceQuotes.js";

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const normalizeList = (value, max = 20) => {
  const source = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  return [
    ...new Set(source.map((item) => normalizeText(item)).filter(Boolean)),
  ].slice(0, max);
};

const quoteActivityLimit = 30;
const APPROVAL_STATUSES = ["pending", "approved", "rejected"];
const publicProviderAccount = { role: "provider", status: { $ne: "disabled" } };

const readProviderRating = async (providerRef) => {
  const [stats] = await Review.aggregate([
    { $match: { providerRef: providerRef } },
    {
      $group: {
        _id: null,
        avg: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);

  return { ratingAvg: stats ? Math.round(stats.avg * 10) / 10 : 0, ratingCount: stats?.count || 0 };
};

export const refreshProviderRating = async (providerRef) => {
  const rating = await readProviderRating(providerRef);
  // Reviews are append-only. A slower refresh must not overwrite a newer rating.
  await ProviderProfile.updateOne({
    userRef: providerRef,
    $or: [{ ratingCount: { $lte: rating.ratingCount } }, { ratingCount: { $exists: false } }],
  }, { $set: rating }, { timestamps: false });
};

export const getMyProviderProfile = async (req, res, next) => {
  try {
    const profile = await getProviderProfile(req.user.id);
    res.status(200).json(profile || null);
  } catch (err) {
    next(err);
  }
};

export const upsertProviderProfile = async (req, res, next) => {
  try {
    if (req.authUser?.role !== "provider") {
      return next(errorHandler(403, "Switch your account to a service profile first"));
    }

    const body = req.body ?? {};
    const businessName = normalizeText(body.businessName);
    if (!businessName) {
      return next(errorHandler(400, "Business name is required"));
    }

    const categories = normalizeList(body.categories).filter((category) =>
      SERVICE_CATEGORIES.includes(category),
    );
    if (categories.length === 0) {
      return next(errorHandler(400, "Choose at least one service category"));
    }

    const phone = normalizePhone(body.phone);
    if (phone === null) {
      return next(errorHandler(400, "Enter a valid international phone number"));
    }

    const updates = {
      businessName,
      categories,
      serviceAreas: normalizeList(body.serviceAreas, 30),
      bio: normalizeText(body.bio),
      phone: phone || "",
    };

    if (businessName.length > 160 || updates.bio.length > 4000) {
      return next(errorHandler(400, "Use up to 160 characters for the name and 4,000 for the bio"));
    }

    const current = await getProviderProfile(req.user.id);
    if (Object.hasOwn(body, "neighborhoods")) {
      if (!Array.isArray(body.neighborhoods) && typeof body.neighborhoods !== "string") {
        return next(errorHandler(400, "Enter neighborhoods separated by commas"));
      }
      const neighborhoods = normalizeList(body.neighborhoods, 31);
      if (neighborhoods.length > 30 || neighborhoods.some((name) => name.length > 100)) {
        return next(errorHandler(400, "Enter up to 30 neighborhoods with at most 100 characters each"));
      }
      updates.neighborhoods = neighborhoods;
    }
    if (Object.hasOwn(body, "workOffered")) {
      if (typeof body.workOffered !== "string" || body.workOffered.trim().length > 1000) {
        return next(errorHandler(400, "Describe the work you offer in up to 1,000 characters"));
      }
      updates.workOffered = body.workOffered.trim();
    }
    if (Object.hasOwn(body, "acceptsUrgentCalls")) {
      if (body.acceptsUrgentCalls !== null && typeof body.acceptsUrgentCalls !== "boolean") {
        return next(errorHandler(400, "Choose yes, no, or not specified for urgent calls"));
      }
      updates.acceptsUrgentCalls = body.acceptsUrgentCalls;
    }
    const acceptsUrgentCalls = Object.hasOwn(updates, "acceptsUrgentCalls")
      ? updates.acceptsUrgentCalls
      : current?.acceptsUrgentCalls;
    if (acceptsUrgentCalls === true && !updates.phone) {
      return next(errorHandler(400, "Add a public phone number to take urgent calls"));
    }
    if (!current) {
      const profile = await ProviderProfile.create({ ...updates, userRef: req.user.id });
      return res.status(200).json(profile);
    }

    const unchanged = Object.entries(updates).every(([field, value]) =>
      JSON.stringify(field === "acceptsUrgentCalls" ? current[field] ?? null : current[field] ?? "") === JSON.stringify(value),
    );
    if (unchanged && current.approvalStatus !== "rejected") {
      return res.status(200).json(current);
    }

    const profile = await ProviderProfile.findOneAndUpdate(
      { _id: current._id, updatedAt: current.updatedAt },
      { $set: { ...updates, approvalStatus: "pending" }, $unset: { rejectionReason: 1 } },
      { returnDocument: "after", runValidators: true },
    );
    if (!profile) return next(errorHandler(409, "The profile changed. Reload it before saving again"));

    res.status(200).json(profile);
  } catch (err) {
    if (err.code === 11000) {
      return next(errorHandler(409, "Your profile already exists. Reload it before saving again"));
    }
    next(err);
  }
};

/** Jobs a provider can quote on. Exact addresses stay hidden until accepted. */
export const listProviderJobs = async (req, res, next) => {
  try {
    const profile = await getProviderProfile(req.user.id);
    if (!profile || profile.approvalStatus !== "approved") {
      return res.status(200).json({
        jobs: [],
        pendingApproval: profile?.approvalStatus !== "approved",
      });
    }

    const query = {
      status: { $in: OPEN_REQUEST_STATUSES },
      ...requestCoverageQuery(profile),
      requesterRef: { $ne: req.user.id },
    };

    const jobs = await ServiceRequest.find(query)
      .sort({ urgency: -1, createdAt: -1 })
      .limit(50)
      .select(
        "category title description urgency city neighborhood preferredDate status createdAt photos +quotes",
      );


    const lookup = await quotesByRequest(jobs);
    res.status(200).json({
      jobs: jobs.map((job) => {
        const { quotes: _, ...details } = job.toObject();
        const myQuote = lookup.get(toId(job._id)).find((quote) => toId(quote.providerRef) === req.user.id);
        return { ...details, myQuote: myQuote ? {
          _id: myQuote._id, amount: myQuote.amount, currency: myQuote.currency,
          message: myQuote.message, status: myQuote.status,
        } : null };
      }),
      pendingApproval: false,
    });
  } catch (err) {
    next(err);
  }
};

export const listProviderAssignments = async (req, res, next) => {
  try {
    const scope = {
      assignedProviderRef: req.user.id,
      status: { $in: ["accepted", "done"] },
    };
    const populateAssignment = (query) => query
      .populate("requesterRef", "username phone")
      .populate("listingRef", "name address");
    const assignments = await populateAssignment(ServiceRequest.find(scope)
      .sort({ updatedAt: -1 }).limit(50));
    const reviewJob = req.query.reviewJob;
    if (typeof reviewJob === "string" && isValidObjectId(reviewJob) &&
        !assignments.some((job) => toId(job._id) === reviewJob)) {
      const target = await populateAssignment(ServiceRequest.findOne({ ...scope, _id: reviewJob }));
      if (target) assignments.unshift(target);
    }

    const reviews = await Review.find({
      providerRef: req.user.id,
      serviceRequestRef: { $in: assignments.map((job) => job._id) },
    }).select("serviceRequestRef rating comment");

    const reviewMap = new Map(
      reviews.map((review) => [toId(review.serviceRequestRef), review]),
    );

    res.status(200).json({
      assignments: assignments.map((job) => ({
        ...job.toObject(),
        myReview: reviewMap.get(toId(job._id)) || null,
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const listProviderQuotes = async (req, res, next) => {
  try {
    const quotes = await findProviderQuotes(req.user.id);
    res.status(200).json({ quotes });
  } catch (err) {
    next(err);
  }
};

export const listProviderReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ providerRef: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("authorRef", "username");

    res.status(200).json({ reviews });
  } catch (err) {
    next(err);
  }
};

export const createQuote = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(errorHandler(404, "Request not found"));
    const profile = await getProviderProfile(req.user.id);
    if (!profile || profile.approvalStatus !== "approved") {
      return next(errorHandler(403, "Your service profile is not approved yet"));
    }
    const job = await ServiceRequest.findById(req.params.id).select("+quotes");
    if (!job) return next(errorHandler(404, "Request not found"));
    if (toId(job.requesterRef) === req.user.id) {
      return next(errorHandler(403, "You cannot quote on your own request"));
    }
    if (!OPEN_REQUEST_STATUSES.includes(job.status)) {
      return next(errorHandler(409, "This request is no longer accepting quotes"));
    }
    if (!providerCoversRequest(profile, job)) {
      return next(errorHandler(403, "This request is outside your service categories or areas"));
    }

    const amount = Number(req.body?.amount);
    const currency = normalizeText(req.body?.currency).toUpperCase() || "USD";
    const message = normalizeText(req.body?.message);
    if (!Number.isFinite(amount) || amount <= 0 || !isSupportedCurrency(currency) || message.length > 2000) {
      return next(errorHandler(400, "Enter a positive amount, a supported currency, and a message of up to 2,000 characters"));
    }

    await initializeRequestQuotes(job);
    const open = { _id: job._id, status: { $in: OPEN_REQUEST_STATUSES } };
    const pending = { providerRef: req.user.id, status: "pending" };
    const timestamp = new Date();
    const edited = await ServiceRequest.findOneAndUpdate(
      { ...open, quotes: { $elemMatch: {
        ...pending,
        $or: [{ amount: { $ne: amount } }, { currency: { $ne: currency } }, { message: { $ne: message } }],
      } } },
      {
        $set: { "quotes.$.amount": amount, "quotes.$.currency": currency, "quotes.$.message": message,
          "quotes.$.updatedAt": timestamp, status: "quoted" },
        $push: { quoteActivity: { $each: [{ kind: "quote-updated", createdAt: timestamp }], $slice: -quoteActivityLimit } },
      },
      { returnDocument: "after", runValidators: true },
    ).select("+quotes");
    if (edited) {
      const quote = edited.quotes.find((item) => toId(item.providerRef) === req.user.id);
      return res.status(200).json({ ...quote.toObject(), serviceRequestRef: job._id });
    }

    const unchanged = await ServiceRequest.findOne({
      ...open, quotes: { $elemMatch: { ...pending, amount, currency, message } },
    }).select("+quotes");
    if (unchanged) {
      const quote = unchanged.quotes.find((item) => toId(item.providerRef) === req.user.id && item.status === "pending");
      return res.status(200).json({ ...quote.toObject(), serviceRequestRef: job._id });
    }

    const quote = { _id: new Types.ObjectId(), ...pending, amount, currency, message,
      createdAt: timestamp, updatedAt: timestamp };
    const created = await ServiceRequest.findOneAndUpdate(
      { ...open, "quotes.providerRef": { $ne: req.user.id } },
      { $push: { quotes: quote }, $set: { status: "quoted" } },
      { returnDocument: "after", runValidators: true },
    ).select("+quotes");
    if (!created) return next(errorHandler(409, "The request or quote changed. Refresh and try again"));
    res.status(201).json({ ...created.quotes.id(quote._id).toObject(), serviceRequestRef: job._id });
  } catch (err) {
    next(err);
  }
};

export const withdrawQuote = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(errorHandler(404, "Quote not found"));
    const ownQuote = { _id: req.params.id, providerRef: req.user.id };
    let request = await ServiceRequest.findOne({ quotes: { $elemMatch: ownQuote } }).select("+quotes");
    if (!request) {
      const legacy = await Quote.findOne(ownQuote).select("serviceRequestRef");
      if (legacy) {
        request = await ServiceRequest.findOne({ _id: legacy.serviceRequestRef, quotes: { $exists: false } }).select("+quotes");
      }
      if (!request) return next(errorHandler(404, "Quote not found"));
    }
    await initializeRequestQuotes(request);
    const quoteId = new Types.ObjectId(req.params.id);
    const activity = { _id: new Types.ObjectId(), kind: "quote-withdrawn", createdAt: new Date() };
    const result = await ServiceRequest.updateOne(
      { _id: request._id, status: { $in: OPEN_REQUEST_STATUSES },
        quotes: { $elemMatch: { ...ownQuote, status: "pending" } } },
      [
        { $set: { quotes: { $filter: { input: "$quotes", as: "quote", cond: { $ne: ["$$quote._id", quoteId] } } } } },
        { $set: {
          status: { $cond: [{ $in: ["pending", "$quotes.status"] }, "quoted", "open"] },
          quoteActivity: { $slice: [{ $concatArrays: [{ $ifNull: ["$quoteActivity", []] }, [activity]] }, -quoteActivityLimit] },
        } },
      ],
      { updatePipeline: true },
    );
    if (!result.matchedCount) return next(errorHandler(409, "A decided or unavailable quote cannot be withdrawn"));
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const getPublicProvider = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Provider not found"));
    }

    const profile = await ProviderProfile.findOne({
      _id: req.params.id,
      approvalStatus: "approved",
    }).populate({ path: "userRef", select: "_id", match: publicProviderAccount });

    if (!profile?.userRef) return next(errorHandler(404, "Provider not found"));

    const [completed, rating] = await Promise.all([
      ServiceRequest.countDocuments({ assignedProviderRef: profile.userRef._id, status: "done" }),
      readProviderRating(profile.userRef._id),
    ]);

    res.status(200).json({
      _id: profile._id,
      businessName: profile.businessName,
      categories: profile.categories,
      serviceAreas: profile.serviceAreas,
      neighborhoods: profile.neighborhoods,
      workOffered: profile.workOffered,
      acceptsUrgentCalls: profile.acceptsUrgentCalls,
      bio: profile.bio,
      phone: profile.phone,
      ...rating,
      completedJobs: completed,
      memberSince: profile.createdAt,
    });
  } catch (err) {
    next(err);
  }
};

export const listPublicProviders = async (req, res, next) => {
  try {
    const category = normalizeText(req.query.category).toLowerCase();
    const query = { approvalStatus: "approved" };
    if (SERVICE_CATEGORIES.includes(category)) query.categories = category;

    const page = Number.parseInt(req.query.page, 10) || 1;
    const pageSize = 50;
    const offset = (Math.min(Math.max(page, 1), 10000) - 1) * pageSize;
    const providers = await ProviderProfile.aggregate([
      { $match: query },
      {
        $lookup: {
          from: User.collection.name,
          localField: "userRef",
          foreignField: "_id",
          pipeline: [{ $match: publicProviderAccount }, { $project: { _id: 1 } }],
          as: "account",
        },
      },
      { $match: { "account.0": { $exists: true } } },
      { $sort: { ratingAvg: -1, ratingCount: -1, _id: 1 } },
      { $skip: offset },
      { $limit: pageSize + 1 },
      { $project: { businessName: 1, categories: 1, serviceAreas: 1, neighborhoods: 1, workOffered: 1, acceptsUrgentCalls: 1, bio: 1, ratingAvg: 1, ratingCount: 1 } },
    ]);

    res.status(200).json({ providers: providers.slice(0, pageSize), hasMore: providers.length > pageSize });
  } catch (err) {
    next(err);
  }
};

export const getProviderApprovals = async (req, res, next) => {
  try {
    const status = normalizeText(req.query.status).toLowerCase();
    const query = APPROVAL_STATUSES.includes(status)
      ? { approvalStatus: status }
      : {};

    const providers = await ProviderProfile.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("userRef", "username email role");

    res.status(200).json({ providers });
  } catch (err) {
    next(err);
  }
};

export const updateProviderApproval = async (req, res, next) => {
  try {
    const approvalStatus = normalizeText(req.body?.approvalStatus).toLowerCase();
    if (!APPROVAL_STATUSES.includes(approvalStatus)) {
      return next(errorHandler(400, "Invalid approval status"));
    }

    if (!isValidObjectId(req.params.id)) return next(errorHandler(404, "Provider not found"));
    const current = await ProviderProfile.findById(req.params.id).select("updatedAt");
    if (!current) return next(errorHandler(404, "Provider not found"));
    const reviewedUpdatedAt = req.body?.reviewedUpdatedAt;
    if (reviewedUpdatedAt !== undefined && reviewedUpdatedAt !== current.updatedAt?.toISOString()) {
      return next(errorHandler(409, "This profile changed. Reload the queue and review it again"));
    }

    const rejectionReason = normalizeText(req.body?.rejectionReason);
    const profile = await ProviderProfile.findOneAndUpdate(
      { _id: current._id, updatedAt: current.updatedAt },
      approvalStatus === "rejected"
        ? { $set: { approvalStatus, rejectionReason } }
        : { $set: { approvalStatus }, $unset: { rejectionReason: 1 } },
      { returnDocument: "after" },
    );
    if (!profile) return next(errorHandler(409, "This profile changed. Reload the queue and review it again"));

    res.status(200).json(profile);
  } catch (err) {
    next(err);
  }
};
