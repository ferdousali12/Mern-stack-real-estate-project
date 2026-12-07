import { useState } from "react";
import { FaEye, FaEyeSlash, FaLock, FaEnvelope } from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell.jsx";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { roleLabel } from "../utils/roles.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const inputClass = (hasError) =>
  `field ${hasError ? "field-error" : ""}`;

export const SignIn = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect");
  const safeRedirect =
    redirect && redirect.startsWith("/") && !redirect.startsWith("//")
      ? redirect
      : null;
  const { setUser } = useUser();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setError(null);
    setFieldErrors((current) => {
      if (!current[e.target.id]) return current;
      const next = { ...current };
      delete next[e.target.id];
      return next;
    });
    setFormData({
      ...formData,
      [e.target.id]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = {};
    const email = formData.email.trim();

    if (!email) {
      validationErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      validationErrors.email = "Enter a valid email address.";
    }

    if (!formData.password) {
      validationErrors.password = "Password is required.";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});

    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Sign in failed");
      }

      const signedInUser = { ...data, role: data.role || "buyer" };
      setUser(signedInUser);

      if (safeRedirect) {
        navigate(safeRedirect);
      } else {
        navigate(signedInUser.role === "buyer" ? "/" : "/profile", {
          state: {
            welcomeMessage: `Welcome back, ${signedInUser.username} (${roleLabel(signedInUser.role)})`,
          },
        });
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your listings and preferences."
      footer={
        <p className="text-slate-500">
          Don&apos;t have an account?{" "}
          <Link
            to={safeRedirect ? `/sign-up?redirect=${encodeURIComponent(safeRedirect)}` : "/sign-up"}
            className="font-semibold text-brand-700 hover:underline"
          >
            Create one free
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1.5" htmlFor="email">
          <span className="field-label">Email</span>
          <div className="relative">
            <FaEnvelope
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="email"
              placeholder="you@example.com"
              className={`${inputClass(fieldErrors.email)} pl-10`}
              id="email"
              required
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
          </div>
          {fieldErrors.email && (
            <p id="email-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1.5" htmlFor="password">
          <span className="field-label">Password</span>
          <div className="relative">
            <FaLock
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              className={`${inputClass(fieldErrors.password)} pl-10 pr-11`}
              id="password"
              required
              autoComplete="current-password"
              value={formData.password}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "password-error" : undefined
              }
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="password-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </label>

        <button
          disabled={loading}
          type="submit"
          className="btn-primary w-full py-3"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </form>
    </AuthShell>
  );
};
