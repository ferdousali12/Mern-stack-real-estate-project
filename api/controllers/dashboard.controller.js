import User from "../model/user.model.js";
import Listing from "../model/listing.model.js";
import Inquiry from "../model/inquiry.model.js";
import Company from "../model/company.model.js";
import ProviderProfile from "../model/providerProfile.model.js";
import ServiceRequest from "../model/serviceRequest.model.js";
import { findProviderQuotes } from "../utils/serviceQuotes.js";
import Review from "../model/review.model.js";
import Tenancy from "../model/tenancy.model.js";
import Report from "../model/report.model.js";
import { errorHandler } from "../error.js";
import {
  companyMemberIds,
  getCompanyForUser,
  getProviderProfile,
} from "../utils/access.js";

const startOfMonth = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
};

const nextDueDate = (dueDay, startDate) => {
  const now = new Date();
  const start = startDate ? new Date(startDate) : now;
  const day = Math.min(Math.max(Number(dueDay) || 1, 1), 28);

  let due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day));
  if (due < start) {
    due = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day));
  }
  if (due.getTime() < Date.now()) {
    due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, day));
  }
  return due;
};

const listingSummary = (listings) => ({
  total: listings.length,
  active: listings.filter((listing) => listing.listingStatus === "active").length,
  pending: listings.filter((listing) => listing.listingStatus === "pending").length,
  sold: listings.filter((listing) => listing.listingStatus === "sold").length,
  rented: listings.filter((listing) => listing.listingStatus === "rented").length,
  phoneReveals: listings.reduce(
    (total, listing) => total + (listing.phoneReveals || 0),
    0,
  ),
  favorites: listings.reduce(
    (total, listing) => total + (listing.favoriteCount || 0),
    0,
  ),
});

const getBuyerSummary = async (user) => {
  const [tenancies, inquiriesSent] = await Promise.all([
    Tenancy.find({ tenantRef: user._id, status: "active" })
      .select("-documents")
      .populate("listingRef", "name images address location")
      .populate("ownerRef", "username phone"),
    Inquiry.countDocuments({ inquirerRef: user._id }),
  ]);

  const activeTenancy = tenancies[0]
    ? {
        ...tenancies[0].toObject(),
        nextRentDue: nextDueDate(
          tenancies[0].dueDay,
          tenancies[0].startDate,
        ),
      }
    : null;

  return {
    savedCount: user.favorites?.length || 0,
    savedSearchCount: user.savedSearches?.length || 0,
    inquiriesSent,
    activeTenancy,
    tenancyCount: tenancies.length,
  };
};

const getSellerSummary = async (user) => {
  const [listings, inquiries, unreadInquiries, company] = await Promise.all([
    Listing.find({ userRef: user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select(
        "name images listingStatus phoneReveals favoriteCount regularPrice currency type createdAt",
      ),
    Inquiry.countDocuments({ posterRef: user._id }),
    Inquiry.countDocuments({ posterRef: user._id, isRead: false }),
    getCompanyForUser(user._id),
  ]);

  return {
    listings: listingSummary(listings),
    inquiries,
    unreadInquiries,
    recentListings: listings.slice(0, 5).map((listing) => ({
      _id: listing._id,
      name: listing.name,
      images: listing.images?.slice(0, 1) || [],
      listingStatus: listing.listingStatus,
      regularPrice: listing.regularPrice,
      currency: listing.currency,
      type: listing.type,
      phoneReveals: listing.phoneReveals,
      favoriteCount: listing.favoriteCount,
      createdAt: listing.createdAt,
    })),
    companyName: company?.name || null,
    hasCompany: Boolean(company),
  };
};

const getCompanySummary = async (user) => {
  const company = await getCompanyForUser(user._id);
  if (!company) {
    return {
      hasCompany: false,
      company: null,
      teamSize: 0,
      listings: listingSummary([]),
      inquiries: 0,
      unreadInquiries: 0,
      listingsThisMonth: 0,
      inquiriesThisMonth: 0,
      recentListings: [],
      team: [],
    };
  }

  const memberIds = companyMemberIds(company);
  const monthStart = startOfMonth();

  const [listings, inquiries, unreadInquiries, inquiriesThisMonth, members] =
    await Promise.all([
      Listing.find({ userRef: { $in: memberIds } })
        .sort({ createdAt: -1 })
        .limit(50)
        .select(
          "name images listingStatus phoneReveals favoriteCount regularPrice currency type createdAt",
        ),
      Inquiry.countDocuments({ posterRef: { $in: memberIds } }),
      Inquiry.countDocuments({ posterRef: { $in: memberIds }, isRead: false }),
      Inquiry.countDocuments({
        posterRef: { $in: memberIds },
        createdAt: { $gte: monthStart },
      }),
      User.find({ _id: { $in: memberIds } }).select("username email role"),
    ]);

  return {
    hasCompany: true,
    company: {
      _id: company._id,
      name: company.name,
      slug: company.slug,
      approvalStatus: company.approvalStatus,
      rejectionReason: company.rejectionReason,
    },
    teamSize: memberIds.length,
    listings: listingSummary(listings),
    inquiries,
    unreadInquiries,
    listingsThisMonth: listings.filter(
      (listing) => listing.createdAt >= monthStart,
    ).length,
    inquiriesThisMonth,
    recentListings: listings.slice(0, 5),
    team: members.map((member) => ({
      _id: member._id,
      username: member.username,
      email: member.email,
      role: member.role,
    })),
  };
};

const getProviderSummary = async (user) => {
  const profile = await getProviderProfile(user._id);

  if (!profile) {
    return {
      hasProfile: false,
      approvalStatus: null,
      openJobs: 0,
      activeJobs: 0,
      completedJobs: 0,
      pendingQuotes: 0,
      ratingAvg: 0,
      ratingCount: 0,
    };
  }

  const [openJobs, activeJobs, completedJobs, pendingQuotes, reviews] =
    await Promise.all([
      ServiceRequest.countDocuments({
        status: "open",
        category: { $in: profile.categories },
        requesterRef: { $ne: user._id },
      }),
      ServiceRequest.countDocuments({
        assignedProviderRef: user._id,
        status: "accepted",
      }),
      ServiceRequest.countDocuments({
        assignedProviderRef: user._id,
        status: "done",
      }),
      findProviderQuotes(user._id, true),
      Review.countDocuments({ providerRef: user._id }),
    ]);

  return {
    hasProfile: true,
    approvalStatus: profile.approvalStatus,
    rejectionReason: profile.rejectionReason,
    openJobs,
    activeJobs,
    completedJobs,
    pendingQuotes,
    ratingAvg: profile.ratingAvg,
    ratingCount: reviews,
  };
};

const getAdminSummary = async () => {
  const [
    users,
    pendingListings,
    openReports,
    pendingCompanies,
    pendingProviders,
    unreadInquiries,
  ] = await Promise.all([
    User.countDocuments(),
    Listing.countDocuments({ listingStatus: "pending" }),
    Report.countDocuments({ status: { $in: ["new", "reviewing"] } }),
    Company.countDocuments({ approvalStatus: "pending" }),
    ProviderProfile.countDocuments({ approvalStatus: "pending" }),
    Inquiry.countDocuments({ isRead: false }),
  ]);

  return {
    users,
    pendingListings,
    openReports,
    pendingCompanies,
    pendingProviders,
    unreadInquiries,
  };
};

export const getDashboardSummary = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select(
      "username role favorites savedSearches",
    );

    if (!user) return next(errorHandler(401, "Your session is invalid"));

    const role = user.role || "buyer";
    const summary = {
      user: { _id: user._id, username: user.username, role },
    };

    if (role === "admin") {
      summary.admin = await getAdminSummary();
    } else if (role === "company") {
      [summary.company, summary.seller] = await Promise.all([
        getCompanySummary(user),
        getSellerSummary(user),
      ]);
    } else if (role === "provider") {
      summary.provider = await getProviderSummary(user);
    } else if (role === "owner" || role === "agent") {
      summary.seller = await getSellerSummary(user);
      summary.buyer = await getBuyerSummary(user);

      // Invited agents keep their account role, so attach agency data here too.
      const company = await getCompanyForUser(user._id);
      if (company) summary.company = await getCompanySummary(user);
    } else {
      summary.buyer = await getBuyerSummary(user);
    }

    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};
