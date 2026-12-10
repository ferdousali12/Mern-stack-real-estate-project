import crypto from "node:crypto";
import Company from "../model/company.model.js";
import CompanyInvite from "../model/companyInvite.model.js";
import { companyMemberIds, getCompanyForUser, toId } from "./access.js";

export const INVITE_TTL_DAYS = 7;

export const createInviteToken = () => crypto.randomBytes(24).toString("hex");

export const inviteExpiry = () =>
  new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

/**
 * Attach a user to any company that invited their email while the invite is
 * still valid. Runs on signup and signin so an invite works even if the person
 * creates their account after being invited.
 */
export const acceptPendingInvites = async (user) => {
  if (!user?.email) return [];

  const invites = await CompanyInvite.find({
    email: user.email.toLowerCase(),
    acceptedAt: { $exists: false },
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: 1 });

  const accepted = [];

  for (const invite of invites) {
    const existing = await getCompanyForUser(user._id);

    // A person can belong to one company at a time.
    if (existing && toId(existing._id) !== toId(invite.companyRef)) {
      invite.revokedAt = new Date();
      await invite.save();
      continue;
    }

    const company = await Company.findById(invite.companyRef);
    if (!company) {
      invite.revokedAt = new Date();
      await invite.save();
      continue;
    }

    if (!companyMemberIds(company).includes(toId(user._id))) {
      company.members.push({ userRef: user._id, role: invite.role || "agent" });
      await company.save();
    }

    if (user.role === "buyer" || user.role === "company") {
      user.role = "agent";
      await user.save();
    }

    invite.acceptedAt = new Date();
    await invite.save();
    accepted.push(company);
    break;
  }

  return accepted;
};
