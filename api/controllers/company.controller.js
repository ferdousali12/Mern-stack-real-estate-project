import { isValidObjectId } from "mongoose";
import Company from "../model/company.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import Inquiry from "../model/inquiry.model.js";
import { errorHandler } from "../error.js";
import {
  companyMemberIds,
  getCompanyForUser,
  isCompanyManager,
  toId,
} from "../utils/access.js";
import { normalizePhone } from "../utils/phone.js";

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const slugify = (value) =>
  normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const APPROVAL_STATUSES = ["pending", "approved", "rejected"];
const MEMBER_ROLES = ["manager", "agent"];

const startOfMonth = () => {
  const date = new Date();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
};

const publicCompany = (company, extra = {}) => ({
  _id: company._id,
  name: company.name,
  slug: company.slug,
  description: company.description,
  city: company.city,
  country: company.country,
  logo: company.logo,
  phone: company.phone,
  email: company.email,
  approvalStatus: company.approvalStatus,
  createdAt: company.createdAt,
  ...extra,
});

export const getMyCompany = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return res.status(200).json(null);

    const memberIds = companyMemberIds(company);
    const members = await User.find({ _id: { $in: memberIds } }).select(
      "username email role phone",
    );

    res.status(200).json({
      ...company.toObject(),
      isManager: isCompanyManager(company, req.user.id),
      members: members.map((member) => {
        const record = company.members?.find(
          (item) => toId(item.userRef) === toId(member._id),
        );
        return {
          _id: member._id,
          username: member.username,
          email: member.email,
          role: member.role,
          memberRole:
            toId(company.ownerRef) === toId(member._id)
              ? "owner"
              : record?.role || "agent",
        };
      }),
    });
  } catch (err) {
    next(err);
  }
};

export const createMyCompany = async (req, res, next) => {
  try {
    const existing = await getCompanyForUser(req.user.id);
    if (existing) {
      return next(errorHandler(409, "You already belong to a company"));
    }

    if (!["company", "admin"].includes(req.authUser?.role)) {
      return next(
        errorHandler(403, "Switch your account to a company profile first"),
      );
    }

    const name = normalizeText(req.body.name);
    if (!name) return next(errorHandler(400, "Company name is required"));

    const company = await Company.create({
      name,
      slug: slugify(name) || `company-${Date.now()}`,
      ownerRef: req.user.id,
      description: normalizeText(req.body.description),
      city: normalizeText(req.body.city),
      country: normalizeText(req.body.country).toUpperCase(),
      logo: normalizeText(req.body.logo),
      email: normalizeText(req.body.email).toLowerCase(),
      phone: normalizePhone(req.body.phone) || "",
    });

    res.status(201).json(company);
  } catch (err) {
    next(err);
  }
};

export const updateMyCompany = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));
    if (!isCompanyManager(company, req.user.id)) {
      return next(errorHandler(403, "Only company managers can edit the profile"));
    }

    const updates = {};

    if (req.body.name !== undefined) {
      const name = normalizeText(req.body.name);
      if (!name) return next(errorHandler(400, "Company name cannot be empty"));
      updates.name = name;
      updates.slug = slugify(name) || company.slug;
    }

    if (req.body.description !== undefined) {
      updates.description = normalizeText(req.body.description);
    }
    if (req.body.city !== undefined) updates.city = normalizeText(req.body.city);
    if (req.body.country !== undefined) {
      updates.country = normalizeText(req.body.country).toUpperCase();
    }
    if (req.body.logo !== undefined) updates.logo = normalizeText(req.body.logo);
    if (req.body.email !== undefined) {
      const email = normalizeText(req.body.email).toLowerCase();
      if (email && !EMAIL_PATTERN.test(email)) {
        return next(errorHandler(400, "Enter a valid company email"));
      }
      updates.email = email;
    }
    if (req.body.phone !== undefined) {
      updates.phone = normalizePhone(req.body.phone) || "";
    }

    if (Object.keys(updates).length === 0) {
      return next(errorHandler(400, "Nothing to update"));
    }

    Object.assign(company, updates);
    await company.save();
    res.status(200).json(company);
  } catch (err) {
    next(err);
  }
};

export const inviteCompanyMember = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));
    if (!isCompanyManager(company, req.user.id)) {
      return next(errorHandler(403, "Only company managers can invite people"));
    }

    const email = normalizeText(req.body.email).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      return next(errorHandler(400, "Enter a valid email address"));
    }

    const invited = await User.findOne({ email });
    if (!invited) {
      return next(
        errorHandler(
          404,
          "No account uses that email yet. Ask them to create an account, then invite again.",
        ),
      );
    }

    if (toId(invited._id) === toId(req.user.id)) {
      return next(errorHandler(400, "You are already on this company"));
    }

    if (companyMemberIds(company).includes(toId(invited._id))) {
      return next(errorHandler(409, "That person is already on your team"));
    }

    const otherCompany = await Company.findOne({
      _id: { $ne: company._id },
      $or: [{ ownerRef: invited._id }, { "members.userRef": invited._id }],
    });
    if (otherCompany) {
      return next(
        errorHandler(409, "That person already belongs to another company"),
      );
    }

    company.members.push({ userRef: invited._id, role: "agent" });
    await company.save();

    // Agency members work with listings, so a buyer account becomes an agent.
    if (invited.role === "buyer") {
      invited.role = "agent";
      await invited.save();
    }

    res.status(200).json({
      _id: invited._id,
      username: invited.username,
      email: invited.email,
      role: invited.role,
      memberRole: "agent",
    });
  } catch (err) {
    next(err);
  }
};

export const updateCompanyMember = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));
    if (!isCompanyManager(company, req.user.id)) {
      return next(errorHandler(403, "Only company managers can change roles"));
    }

    const role = normalizeText(req.body.role).toLowerCase();
    if (!MEMBER_ROLES.includes(role)) {
      return next(errorHandler(400, "Member role must be manager or agent"));
    }

    if (toId(company.ownerRef) === toId(req.params.userId)) {
      return next(errorHandler(400, "The company owner keeps their role"));
    }

    const member = company.members.find(
      (item) => toId(item.userRef) === toId(req.params.userId),
    );
    if (!member) return next(errorHandler(404, "Team member not found"));

    member.role = role;
    await company.save();
    res.status(200).json({ userRef: member.userRef, memberRole: member.role });
  } catch (err) {
    next(err);
  }
};

export const removeCompanyMember = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));
    if (!isCompanyManager(company, req.user.id)) {
      return next(errorHandler(403, "Only company managers can remove people"));
    }

    if (toId(company.ownerRef) === toId(req.params.userId)) {
      return next(errorHandler(400, "The company owner cannot be removed"));
    }

    if (toId(req.params.userId) === toId(req.user.id)) {
      return next(errorHandler(400, "Ask another manager to remove you"));
    }

    const before = company.members.length;
    company.members = company.members.filter(
      (member) => toId(member.userRef) !== toId(req.params.userId),
    );

    if (company.members.length === before) {
      return next(errorHandler(404, "Team member not found"));
    }

    await company.save();
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

export const getCompanyListings = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));

    const listings = await Listing.find({
      userRef: { $in: companyMemberIds(company) },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .select(
        "name images type currency regularPrice listingStatus phoneReveals favoriteCount createdAt",
      );

    res.status(200).json({ listings, total: listings.length });
  } catch (err) {
    next(err);
  }
};

export const getCompanyStats = async (req, res, next) => {
  try {
    const company = await getCompanyForUser(req.user.id);
    if (!company) return next(errorHandler(404, "Company not found"));

    const memberIds = companyMemberIds(company);
    const monthStart = startOfMonth();

    const [listings, inquiriesThisMonth, newInquiries] = await Promise.all([
      Listing.find({ userRef: { $in: memberIds } }).select(
        "listingStatus phoneReveals favoriteCount createdAt",
      ),
      Inquiry.countDocuments({
        posterRef: { $in: memberIds },
        createdAt: { $gte: monthStart },
      }),
      Inquiry.countDocuments({
        posterRef: { $in: memberIds },
        status: "new",
      }),
    ]);

    res.status(200).json({
      teamSize: memberIds.length,
      listings: listings.length,
      activeListings: listings.filter(
        (listing) => listing.listingStatus === "active",
      ).length,
      pendingListings: listings.filter(
        (listing) => listing.listingStatus === "pending",
      ).length,
      newInquiries,
      inquiriesThisMonth,
      listingsThisMonth: listings.filter(
        (listing) => listing.createdAt >= monthStart,
      ).length,
      phoneReveals: listings.reduce(
        (total, listing) => total + (listing.phoneReveals || 0),
        0,
      ),
      favorites: listings.reduce(
        (total, listing) => total + (listing.favoriteCount || 0),
        0,
      ),
    });
  } catch (err) {
    next(err);
  }
};

export const getPublicCompany = async (req, res, next) => {
  try {
    const key = normalizeText(req.params.id);

    if (!key) return next(errorHandler(404, "Company not found"));

    const company = isValidObjectId(key)
      ? await Company.findOne({ _id: key, approvalStatus: "approved" })
      : await Company.findOne({ slug: key, approvalStatus: "approved" });

    if (!company) return next(errorHandler(404, "Company not found"));

    const memberIds = companyMemberIds(company);
    const listings = await Listing.find({
      userRef: { $in: memberIds },
      listingStatus: "active",
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .select(
        "name images type currency regularPrice beds baths areaSqm propertyKind location address favoriteCount",
      );

    const members = await User.find({ _id: { $in: memberIds } }).select(
      "username",
    );

    res.status(200).json(
      publicCompany(company, {
        teamSize: memberIds.length,
        members: members.map((member) => ({ username: member.username })),
        listings,
        listingCount: listings.length,
      }),
    );
  } catch (err) {
    next(err);
  }
};

export const listPublicCompanies = async (req, res, next) => {
  try {
    const companies = await Company.find({ approvalStatus: "approved" })
      .sort({ name: 1 })
      .limit(50)
      .select("name slug city country logo description");

    res.status(200).json({ companies });
  } catch (err) {
    next(err);
  }
};

export const getCompanyApprovals = async (req, res, next) => {
  try {
    const status = normalizeText(req.query.status).toLowerCase();
    const query = APPROVAL_STATUSES.includes(status)
      ? { approvalStatus: status }
      : {};

    const companies = await Company.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("ownerRef", "username email role");

    res.status(200).json({ companies });
  } catch (err) {
    next(err);
  }
};

export const updateCompanyApproval = async (req, res, next) => {
  try {
    const approvalStatus = normalizeText(req.body.approvalStatus).toLowerCase();
    if (!APPROVAL_STATUSES.includes(approvalStatus)) {
      return next(errorHandler(400, "Invalid approval status"));
    }

    const company = await Company.findById(req.params.id);
    if (!company) return next(errorHandler(404, "Company not found"));

    company.approvalStatus = approvalStatus;
    company.rejectionReason =
      approvalStatus === "rejected"
        ? normalizeText(req.body.rejectionReason)
        : undefined;
    await company.save();

    res.status(200).json(company);
  } catch (err) {
    next(err);
  }
};
