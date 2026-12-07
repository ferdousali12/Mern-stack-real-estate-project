import { useEffect, useMemo, useState } from "react";
import {
  FaBan,
  FaCheckCircle,
  FaSearch,
  FaShieldAlt,
  FaUserShield,
  FaUsers,
} from "react-icons/fa";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";

const roles = ["admin", "agent", "owner", "buyer"];
const statuses = ["active", "disabled"];

function StatCard({ icon: Icon, label, value, tone = "brand" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
    slate: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="card flex items-center gap-3 p-4">
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="font-display text-xl font-extrabold text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

export const Admin = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;

    const loadUsers = async () => {
      try {
        const res = await fetch("/api/admin/users", { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not load users");
        if (active) setUsers(data);
      } catch (err) {
        if (active) setError(friendlyErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUsers();

    return () => {
      active = false;
    };
  }, []);

  const updateUser = async (userId, field, value) => {
    try {
      setError(null);
      const res = await fetch(`/api/admin/users/${userId}/${field}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ [field]: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update user");
      setUsers((current) =>
        current.map((item) => (item._id === userId ? data : item)),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((user) => (user.status || "active") === "active")
        .length,
      disabled: users.filter((user) => user.status === "disabled").length,
      admins: users.filter((user) => user.role === "admin").length,
    }),
    [users],
  );

  const visibleUsers = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return users;

    return users.filter(
      (user) =>
        user.username?.toLowerCase().includes(term) ||
        user.email?.toLowerCase().includes(term) ||
        user.role?.toLowerCase().includes(term),
    );
  }, [users, query]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="skeleton h-8 w-64" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton mt-6 h-80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            <FaShieldAlt aria-hidden="true" />
            Admin only
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            User administration
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage account roles and status across the marketplace.
          </p>
        </div>
        <span className="chip">
          <FaUsers aria-hidden="true" />
          {stats.total} users
        </span>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FaUsers} label="Total users" value={stats.total} />
        <StatCard
          icon={FaCheckCircle}
          label="Active"
          value={stats.active}
          tone="brand"
        />
        <StatCard
          icon={FaBan}
          label="Disabled"
          value={stats.disabled}
          tone="red"
        />
        <StatCard
          icon={FaUserShield}
          label="Admins"
          value={stats.admins}
          tone="slate"
        />
      </div>

      {error && (
        <p
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      <section className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            All accounts
          </h2>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:bg-white">
            <FaSearch className="text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, email, or role…"
              aria-label="Search users"
              className="w-52 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUsers.map((item) => (
                <tr key={item._id} className="transition hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white">
                        {item.username?.charAt(0).toUpperCase() || "U"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {item.username}
                        </p>
                        <div className="mt-0.5">
                          <RoleBadge role={item.role} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="field w-auto py-1.5 text-xs capitalize"
                      value={item.role}
                      onChange={(event) =>
                        updateUser(item._id, "role", event.target.value)
                      }
                      aria-label={`Role for ${item.username}`}
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className={`field w-auto py-1.5 text-xs capitalize ${
                        item.status === "disabled" ? "text-red-600" : ""
                      }`}
                      value={item.status || "active"}
                      onChange={(event) =>
                        updateUser(item._id, "status", event.target.value)
                      }
                      aria-label={`Status for ${item.username}`}
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {visibleUsers.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-500">
            No accounts match &ldquo;{query}&rdquo;.
          </p>
        )}
      </section>
    </div>
  );
};
