import { roleBadgeClasses, roleLabel } from "../utils/roles.js";

export function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${roleBadgeClasses(role)}`}
    >
      {roleLabel(role)}
    </span>
  );
}
