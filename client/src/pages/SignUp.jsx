import { useState } from "react";
import {
  FaEye,
  FaEyeSlash,
  FaLock,
  FaEnvelope,
  FaUser,
} from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthShell } from "../components/AuthShell.jsx";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";

const initialFormData = {
  username: "",
  email: "",
  password: "",
  role: "buyer",
};

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const validateForm = (formData) => {
  const errors = {};
  const username = formData.username.trim();
  const email = formData.email.trim();

  if (!username) {
    errors.username = "Username is required.";
  } else if (username.length < 3) {
    errors.username = "Username must be at least 3 characters.";
  }

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!formData.password) {
    errors.password = "Password is required.";
  } else if (formData.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }

  return errors;
};

const inputClass = (hasError) => `field ${hasError ? "field-error" : ""}`;

export const SignUp = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get("redirect");
  const safeRedirect =
    redirectParam &&
    redirectParam.startsWith("/") &&
    !redirectParam.startsWith("//")
      ? redirectParam
      : null;
  const { setUser } = useUser();
  const [formData, setFormData] = useState(initialFormData);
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

    const validationErrors = validateForm(formData);

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});

    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Sign up failed");
      }

      setUser(data);
      navigate(safeRedirect || "/profile");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start browsing, save your preferences, and list properties."
      footer={
        <p className="text-slate-500">
          Already have an account?{" "}
          <Link
            to={safeRedirect ? `/sign-in?redirect=${encodeURIComponent(safeRedirect)}` : "/sign-in"}
            className="font-semibold text-brand-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1.5" htmlFor="username">
          <span className="field-label">Username</span>
          <div className="relative">
            <FaUser
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Choose a username"
              className={`${inputClass(fieldErrors.username)} pl-10`}
              id="username"
              required
              minLength={3}
              autoComplete="username"
              value={formData.username}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={
                fieldErrors.username ? "username-error" : undefined
              }
            />
          </div>
          {fieldErrors.username && (
            <p id="username-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.username}
            </p>
          )}
        </label>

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
              placeholder="At least 6 characters"
              className={`${inputClass(fieldErrors.password)} pl-10 pr-11`}
              id="password"
              required
              minLength={6}
              autoComplete="new-password"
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

        <label className="flex flex-col gap-1.5" htmlFor="role">
          <span className="field-label">Account type</span>
          <select
            id="role"
            value={formData.role}
            onChange={handleChange}
            className="field"
          >
            <option value="buyer">Buyer</option>
            <option value="owner">Property owner (rentals)</option>
            <option value="agent">Real estate agent (rentals and sales)</option>
          </select>
          <span className="text-xs text-slate-500">
            Owners can list rentals; agents can list rentals and sales.
          </span>
        </label>

        <button
          disabled={loading}
          type="submit"
          className="btn-primary w-full py-3"
        >
          {loading ? "Creating account…" : "Create account"}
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
