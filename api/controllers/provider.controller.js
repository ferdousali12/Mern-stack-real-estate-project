import { isValidObjectId } from "mongoose";
import ProviderProfile, {
  SERVICE_CATEGORIES,
} from "../model/providerProfile.model.js";
import ServiceRequest from "../model/serviceRequest.model.js";
import Quote from "../model/quote.model.js";
import Review from "../model/review.model.js";
import { errorHandler } from "../error.js";
import { getProviderProfile, toId } from "../utils/access.js";
import { normalizePhone } from "../utils/phone.js";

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

const APPROVAL_STATUSES = ["pending", "approved", "rejected"];
const JOB_STATUSES = ["open", "quoted"];

export const refreshProviderRating = async (providerRef) => {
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

  await ProviderProfile.updateOne(
    { userRef: providerRef },
    {
      $set: {
        ratingAvg: stats ? Math.round(stats.avg * 10) / 10 : 0,
        ratingCount: stats?.count || 0,
      },
    },
  );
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

    const businessName = normalizeText(req.body.businessName);
    if (!businessName) {
      return next(errorHandler(400, "Business name is required"));
    }

    const categories = normalizeList(req.body.categories).filter((category) =>
      SERVICE_CATEGORIES.includes(category),
    );
    if (categories.length === 0) {
      return next(errorHandler(400, "Choose at least one service category"));
    }

    const phone = normalizePhone(req.body.phone);
    if (phone === null) {
      return next(errorHandler(400, "Enter a valid international phone number"));
    }

    const updates = {
      businessName,
      categories,
      serviceAreas: normalizeList(req.body.serviceAreas, 30),
      bio: normalizeText(req.body.bio),
      phone: phone || "",
    };

    const profile = await ProviderProfile.findOneAndUpdate(
      { userRef: req.user.id },
      { $set: updates, $setOnInsert: { userRef: req.user.id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );

    res.status(200).json(profile);
  } catch (err) {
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
      status: { $in: JOB_STATUSES },
      category: { $in: profile.categories },
      requesterRef: { $ne: req.user.id },
    };

    if (profile.serviceAreas.length > 0) {
      query.$or = [
        { city: { $in: profile.serviceAreas } },
        { city: { $in: [null, ""] } },
      ];
    }

    const jobs = await ServiceRequest.find(query)
      .sort({ urgency: -1, createdAt: -1 })
      .limit(50)
      .select(
        "category title description urgency city preferredDate status createdAt photos",
      );

    const quotes = await Quote.find({
      providerRef: req.user.id,
      serviceRequestRef: { $in: jobs.map((job) => job._id) },
    }).select("serviceRequestRef amount currency status");

    const quoteMap = new Map(
      quotes.map((quote) => [toId(quote.serviceRequestRef), quote]),
    );

    res.status(200).json({
      jobs: jobs.map((job) => ({
        ...job.toObject(),
        myQuote: quoteMap.get(toId(job._id)) || null,
      })),
      pendingApproval: false,
    });
  } catch (err) {
    next(err);
  }
};

export const listProviderAssignments = async (req, res, next) => {
  try {
    const assignments = await ServiceRequest.find({
      assignedProviderRef: req.user.id,
      status: { $in: ["accepted", "done"] },
    })
      .sort({ updatedAt: -1 })
      .limit(50)
      .populate("requesterRef", "username phone")
      .populate("listingRef", "name address");

    const reviews = await Review.find({
      providerRef: req.user.id,
      serviceRequestRef: { $in: assignments.map((job) => job._id) },
    }).select("serviceRequestRef rating");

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
    const quotes = await Quote.find({ providerRef: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("serviceRequestRef", "title category status city createdAt");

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
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Request not found"));
    }

    const profile = await getProviderProfile(req.user.id);
    if (!profile || profile.approvalStatus !== "approved") {
      return next(errorHandler(403, "Your service profile is not approved yet"));
    }

    const job = await ServiceRequest.findById(req.params.id);
    if (!job) return next(errorHandler(404, "Request not found"));

    if (toId(job.requesterRef) === toId(req.user.id)) {
      return next(errorHandler(403, "You cannot quote on your own request"));
    }

    if (!["open", "quoted"].includes(job.status)) {
      return next(errorHandler(400, "This request is no longer accepting quotes"));
    }

    if (!profile.categories.includes(job.category)) {
      return next(errorHandler(403, "This job is outside your service categories"));
    }

    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return next(errorHandler(400, "Enter a quote amount greater than 0"));
    }

    const existing = await Quote.findOne({
      serviceRequestRef: job._id,
      providerRef: req.user.id,
    });

    if (existing && existing.status !== "pending") {
      return next(errorHandler(400, "You cannot change a decided quote"));
    }

    const quote = await Quote.findOneAndUpdate(
      { serviceRequestRef: job._id, providerRef: req.user.id },
      {
        $set: {
          amount,
          currency: normalizeText(req.body.currency).toUpperCase() || "USD",
          message: normalizeText(req.body.message),
        },
        $setOnInsert: { status: "pending" },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );

    if (job.status === "open") {
      job.status = "quoted";
      await job.save();
    }

    res.status(existing ? 200 : 201).json(quote);
  } catch (err) {
    if (err.code === 11000) {
      return next(errorHandler(409, "You already quoted on this request"));
    }
    next(err);
  }
};

export const withdrawQuote = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Quote not found"));
    }

    const quote = await Quote.findOne({
      _id: req.params.id,
      providerRef: req.user.id,
    });

    if (!quote) return next(errorHandler(404, "Quote not found"));
    if (quote.status !== "pending") {
      return next(errorHandler(400, "A decided quote cannot be withdrawn"));
    }

    await quote.deleteOne();

    const remaining = await Quote.countDocuments({
      serviceRequestRef: quote.serviceRequestRef,
      status: "pending",
    });
    if (remaining === 0) {
      await ServiceRequest.updateOne(
        { _id: quote.serviceRequestRef, status: "quoted" },
        { $set: { status: "open" } },
      );
    }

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
    }).populate("userRef", "username");

    if (!profile) return next(errorHandler(404, "Provider not found"));

    const completed = await ServiceRequest.countDocuments({
      assignedProviderRef: profile.userRef?._id,
      status: "done",
    });

    res.status(200).json({
      _id: profile._id,
      businessName: profile.businessName,
      categories: profile.categories,
      serviceAreas: profile.serviceAreas,
      bio: profile.bio,
      phone: profile.phone,
      ratingAvg: profile.ratingAvg,
      ratingCount: profile.ratingCount,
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

    const providers = await ProviderProfile.find(query)
      .sort({ ratingAvg: -1, ratingCount: -1 })
      .limit(50)
      .select(
        "businessName categories serviceAreas bio ratingAvg ratingCount",
      );

    res.status(200).json({ providers });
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
    const approvalStatus = normalizeText(req.body.approvalStatus).toLowerCase();
    if (!APPROVAL_STATUSES.includes(approvalStatus)) {
      return next(errorHandler(400, "Invalid approval status"));
    }

    const profile = await ProviderProfile.findById(req.params.id);
    if (!profile) return next(errorHandler(404, "Provider not found"));

    profile.approvalStatus = approvalStatus;
    profile.rejectionReason =
      approvalStatus === "rejected"
        ? normalizeText(req.body.rejectionReason)
        : undefined;
    await profile.save();

    res.status(200).json(profile);
  } catch (err) {
    next(err);
  }
};
