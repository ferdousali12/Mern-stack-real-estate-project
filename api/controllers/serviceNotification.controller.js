import Review from "../model/review.model.js";
import ServiceRequest from "../model/serviceRequest.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { getProviderProfile, toId } from "../utils/access.js";
import { requestCoverageQuery } from "../utils/serviceCoverage.js";
import { OPEN_REQUEST_STATUSES, quotesByRequest } from "../utils/serviceQuotes.js";

const feedLimit = 30;
const historyMs = 30 * 24 * 60 * 60 * 1000;

export const getServiceNotifications = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const userId = req.user.id;
    const through = new Date();
    const cutoff = new Date(through.getTime() - historyMs);
    const [profile, account, requests] = await Promise.all([
      req.authUser.role === "provider" ? getProviderProfile(userId) : null,
      User.findById(userId).select("_id +serviceNotificationsReadAt").lean(),
      ServiceRequest.find({ requesterRef: userId, updatedAt: { $gte: cutoff } })
        .select("title completedAt +quotes +quoteActivity").sort({ updatedAt: -1 }).limit(50).lean(),
    ]);

    const [matching, quoteLookup, accepted, reviews] = await Promise.all([
      profile?.approvalStatus === "approved" ? ServiceRequest.find({
        ...requestCoverageQuery(profile),
        status: { $in: OPEN_REQUEST_STATUSES },
        requesterRef: { $ne: userId },
        createdAt: { $gte: cutoff, $lte: through },
      }).select("title createdAt").sort({ createdAt: -1 }).limit(feedLimit).lean() : [],
      quotesByRequest(requests),
      req.authUser.role === "provider" ? ServiceRequest.find({
        assignedProviderRef: userId,
        status: { $in: ["accepted", "done"] },
        quoteAcceptedAt: { $gte: cutoff, $lte: through },
      }).select("title quoteAcceptedAt").sort({ quoteAcceptedAt: -1 }).limit(feedLimit).lean() : [],
      req.authUser.role === "provider" ? Review.find({
        providerRef: userId, createdAt: { $gte: cutoff, $lte: through },
      }).select("serviceRequestRef createdAt").sort({ createdAt: -1 }).limit(feedLimit)
        .populate({ path: "serviceRequestRef", select: "title", match: { assignedProviderRef: userId, status: "done" } }).lean() : [],
    ]);

    const events = matching.map((request) => ({
      id: `request:${request._id}`, kind: "request", title: request.title, createdAt: request.createdAt,
    }));
    for (const review of reviews) {
      if (!review.serviceRequestRef) continue;
      events.push({
        id: `review:${review._id}`, kind: "review", requestId: review.serviceRequestRef._id,
        title: review.serviceRequestRef.title, createdAt: review.createdAt,
      });
    }
    for (const request of accepted) {
      events.push({
        id: `quote-accepted:${request._id}`, kind: "quote-accepted", requestId: request._id,
        title: request.title, createdAt: request.quoteAcceptedAt,
      });
    }
    for (const request of requests) {
      if (request.completedAt >= cutoff && request.completedAt <= through) {
        events.push({
          id: `job-completed:${request._id}`, kind: "job-completed", requestId: request._id,
          title: request.title, createdAt: request.completedAt,
        });
      }
      for (const activity of request.quoteActivity || []) {
        if (activity.createdAt >= cutoff && activity.createdAt <= through) {
          events.push({
            id: `quote-activity:${activity._id}`, kind: activity.kind, requestId: request._id,
            title: request.title, createdAt: activity.createdAt,
          });
        }
      }
      for (const quote of quoteLookup.get(toId(request._id))) {
        if (quote.createdAt >= cutoff && quote.createdAt <= through) {
          events.push({ id: `quote:${quote._id}`, kind: "quote", title: request.title, createdAt: quote.createdAt });
        }
      }
    }

    const readAt = account?.serviceNotificationsReadAt;
    const items = events.sort((a, b) => b.createdAt - a.createdAt).slice(0, feedLimit)
      .map((event) => ({ ...event, unread: !readAt || event.createdAt > readAt }));
    res.json({ items, unread: items.filter((item) => item.unread).length, through });
  } catch (err) {
    next(err);
  }
};

export const readServiceNotifications = async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  try {
    const value = req.body?.through;
    const through = typeof value === "string" ? new Date(value) : null;
    if (!through || !Number.isFinite(through.getTime()) || through > new Date()) {
      return next(errorHandler(400, "Refresh your notifications and try again"));
    }
    await User.updateOne({ _id: req.user.id }, { $max: { serviceNotificationsReadAt: through } }, { timestamps: false });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};
