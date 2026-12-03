import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { roleLabel } from "../utils/roles.js";
import { friendlyErrorMessage } from "../utils/errors.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const inputClass = (hasError) =>
  `border p-3 rounded-lg ${hasError ? "border-red-500" : ""}`;

export const SignIn = () => {
  const navigate = useNavigate();
  const { setUser } = useUser();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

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

      navigate(signedInUser.role === "buyer" ? "/" : "/profile", {
        state: {
          welcomeMessage: `Welcome back, ${signedInUser.username} (${roleLabel(signedInUser.role)})`,
        },
      });
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-3 max-w-lg mx-auto">
      <h1 className="text-3xl text-center font-semibold my-7">Sign In</h1>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1" htmlFor="email">
          <span className="font-medium text-slate-700">Email</span>
          <input
            type="email"
            placeholder="you@example.com"
            className={inputClass(fieldErrors.email)}
            id="email"
            required
            value={formData.email}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
          {fieldErrors.email && (
            <p id="email-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1" htmlFor="password">
          <span className="font-medium text-slate-700">Password</span>
          <input
            type="password"
            placeholder="password"
            className={inputClass(fieldErrors.password)}
            id="password"
            required
            minLength={6}
            value={formData.password}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error" : undefined
            }
          />
          {fieldErrors.password && (
            <p id="password-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </label>

        <button
          disabled={loading}
          className="bg-slate-700 text-white p-3 rounded-lg uppercase hover:opacity-95 disabled:opacity-80"
        >
          {loading ? "Loading..." : "Sign In"}
        </button>
        {error && (
          <p className="text-red-500" role="alert">
            {error}
          </p>
        )}
      </form>
      <div className="flex gap-3 mt-5">
        <p>Don't have an account?</p>
        <Link to="/sign-up">
          <span className="text-blue-700">Sign Up</span>
        </Link>
      </div>
    </div>
  );
};
