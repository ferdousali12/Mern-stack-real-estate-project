import mongoose from "mongoose";
import Company from "../model/company.model.js";
import ProviderProfile from "../model/providerProfile.model.js";
import Tenancy from "../model/tenancy.model.js";

export const toId = (value) => (value ? String(value) : "");

export const isObjectId = (value) => mongoose.isValidObjectId(value);

/**
 * Find the company a user belongs to, whether they own it or were invited as a
 * member. Returns null for users outside any agency.
 */
export const getCompanyForUser = async (userId) =>
  Company.findOne({
    $or: [{ ownerRef: userId }, { "members.userRef": userId }],
  });

export const companyMemberIds = (company) => {
  if (!company) return [];
  const ids = [toId(company.ownerRef)];
  for (const member of company.members || []) {
    ids.push(toId(member.userRef));
  }
  return [...new Set(ids.filter(Boolean))];
};

export const isCompanyManager = (company, userId) => {
  if (!company) return false;
  if (toId(company.ownerRef) === toId(userId)) return true;
  return (company.members || []).some(
    (member) =>
      toId(member.userRef) === toId(userId) &&
      ["owner", "manager"].includes(member.role),
  );
};

export const isCompanyMember = (company, userId) =>
  companyMemberIds(company).includes(toId(userId));

export const getProviderProfile = async (userId) =>
  ProviderProfile.findOne({ userRef: userId });

/** A tenancy is visible to its tenant, its owner, and admins only. */
export const canViewTenancy = (tenancy, user) =>
  Boolean(user) &&
  (user.role === "admin" ||
    toId(tenancy.tenantRef) === toId(user._id) ||
    toId(tenancy.ownerRef) === toId(user._id));

export const findTenancyForUser = async (tenancyId, user) => {
  if (!isObjectId(tenancyId)) return null;
  const tenancy = await Tenancy.findById(tenancyId);
  if (!tenancy) return null;
  return canViewTenancy(tenancy, user) ? tenancy : null;
};
