const roleStyles = {
  agent: { label: "Agent", classes: "bg-blue-100 text-blue-800" },
  owner: { label: "Owner", classes: "bg-emerald-100 text-emerald-800" },
  buyer: { label: "Buyer", classes: "bg-slate-200 text-slate-700" },
  admin: { label: "Admin", classes: "bg-purple-100 text-purple-800" },
  company: { label: "Company", classes: "bg-indigo-100 text-indigo-800" },
  provider: { label: "Service pro", classes: "bg-amber-100 text-amber-800" },
};

const getRole = (role) => roleStyles[role || "buyer"] || roleStyles.buyer;

export const roleLabel = (role) => getRole(role).label;
export const roleBadgeClasses = (role) => getRole(role).classes;
