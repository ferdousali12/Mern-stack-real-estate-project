import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

const inputClass = (hasError) =>
  `border p-3 rounded-lg ${hasError ? "border-red-500" : ""}`;

export const SignUp = () => {
  const navigate = useNavigate();
  const { setUser } = useUser();
  const [formData, setFormData] = useState(initialFormData);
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
      navigate("/profile");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-3 max-w-lg mx-auto">
      <h1 className="text-3xl text-center font-semibold my-7">Sign Up</h1>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1" htmlFor="username">
          <span className="font-medium text-slate-700">Username</span>
          <input
            type="text"
            placeholder="username"
            className={inputClass(fieldErrors.username)}
            id="username"
            required
            minLength={3}
            value={formData.username}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={
              fieldErrors.username ? "username-error" : undefined
            }
          />
          {fieldErrors.username && (
            <p id="username-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.username}
            </p>
          )}
        </label>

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

        <label className="flex flex-col gap-1" htmlFor="role">
          <span className="font-medium text-slate-700">Account type</span>
          <select
            id="role"
            value={formData.role}
            onChange={handleChange}
            className="border p-3 rounded-lg"
          >
            <option value="buyer">Buyer</option>
            <option value="owner">Property owner (rentals)</option>
            <option value="agent">Real estate agent (rentals and sales)</option>
          </select>
        </label>

        <button
          disabled={loading}
          className="bg-slate-700 text-white p-3 rounded-lg uppercase hover:opacity-95 disabled:opacity-80"
        >
          {loading ? "Loading..." : "Sign Up"}
        </button>
        {error && (
          <p className="text-red-500" role="alert">
            {error}
          </p>
        )}
      </form>
      <div className="flex gap-3 mt-5">
        <p>Already have an account?</p>
        <Link to="/sign-in">
          <span className="text-blue-700">Sign in</span>
        </Link>
      </div>
    </div>
  );
};
