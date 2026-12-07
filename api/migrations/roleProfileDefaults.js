import User from "../model/user.model.js";
import Company from "../model/company.model.js";
import ProviderProfile from "../model/providerProfile.model.js";
import Tenancy from "../model/tenancy.model.js";

const VALID_ROLES = [
  "admin",
  "agent",
  "owner",
  "buyer",
  "company",
  "provider",
];

const ROLE_ALIASES = {
  agency: "company",
  service: "provider",
  "service-pro": "provider",
};

/**
 * Safe, repeatable startup migration for the Phase 5 role expansion. It only
 * fills missing values and translates the legacy agency/service labels, so it
 * can run on every boot without rewriting valid data.
 */
export const applyRoleProfileDefaults = async () => {
  for (const [legacy, role] of Object.entries(ROLE_ALIASES)) {
    await User.updateMany({ role: legacy }, { $set: { role } });
  }

  const invalidRoles = await User.updateMany(
    { role: { $nin: VALID_ROLES } },
    { $set: { role: "buyer" } },
  );

  const missingFavorites = await User.updateMany(
    { favorites: { $exists: false } },
    { $set: { favorites: [] } },
  );

  const missingSavedSearches = await User.updateMany(
    { savedSearches: { $exists: false } },
    { $set: { savedSearches: [] } },
  );

  const companyApprovals = await Company.updateMany(
    { approvalStatus: { $nin: ["pending", "approved", "rejected"] } },
    { $set: { approvalStatus: "pending" } },
  );

  const providerApprovals = await ProviderProfile.updateMany(
    { approvalStatus: { $nin: ["pending", "approved", "rejected"] } },
    { $set: { approvalStatus: "pending" } },
  );

  const tenancyStatuses = await Tenancy.updateMany(
    { status: { $nin: ["active", "ended"] } },
    { $set: { status: "active" } },
  );

  const modified =
    invalidRoles.modifiedCount +
    missingFavorites.modifiedCount +
    missingSavedSearches.modifiedCount +
    companyApprovals.modifiedCount +
    providerApprovals.modifiedCount +
    tenancyStatuses.modifiedCount;

  if (modified > 0) {
    console.log(`Role/profile defaults complete: ${modified} documents updated`);
  }
};
