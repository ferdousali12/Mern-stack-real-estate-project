import { useState } from "react";
import {
  FaArrowLeft,
  FaArrowRight,
  FaBuilding,
  FaCheck,
  FaEye,
  FaEyeSlash,
  FaHome,
  FaLock,
  FaEnvelope,
  FaSearch,
  FaTools,
  FaUser,
  FaUserTie,
} from "react-icons/fa";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { AuthShell } from "../components/AuthShell.jsx";
import { BRAND } from "../config/brand.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { getRoleHome, safeInternalPath } from "../utils/postAuthRedirect.js";
import { roleLabel } from "../utils/roles.js";

const ROLE_CARDS = [
  {
    value: "buyer",
    title: "I want to find a home",
    text: "Browse rentals and homes for sale.",
    icon: FaSearch,
  },
  {
    value: "owner",
    title: "I own a property",
    text: "List a rental and manage inquiries.",
    icon: FaHome,
  },
  {
    value: "agent",
    title: "I'm an agent",
    text: "List rentals and sales for clients.",
    icon: FaUserTie,
  },
  {
    value: "company",
    title: "I run an agency",
    text: "Manage a team and shared leads.",
    icon: FaBuilding,
  },
  {
    value: "provider",
    title: "I offer home services",
    text: "Get repair and maintenance requests.",
    icon: FaTools,
  },
];

const ROLE_ALIASES = {
  agency: "company",
  company: "company",
  service: "provider",
  "service-pro": "provider",
  provider: "provider",
  buyer: "buyer",
  owner: "owner",
  agent: "agent",
};

const normalizeRole = (value) => ROLE_ALIASES[value] || "buyer";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const passwordScoreFor = (password) => {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return password.length >= 6 ? Math.max(score, 1) : 0;
};

const STRENGTH = [
  { label: "Too short", tone: "bg-red-400" },
  { label: "Weak", tone: "bg-amber-400" },
  { label: "Okay", tone: "bg-yellow-400" },
  { label: "Good", tone: "bg-brand-500" },
  { label: "Strong", tone: "bg-brand-600" },
];

const inputClass = (hasError) => `field ${hasError ? "field-error" : ""}`;

const validateDetails = (formData, consent) => {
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

  if (!consent) {
    errors.consent = "Please agree to the terms to continue.";
  }

  return errors;
};

export const SignUp = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectParam =
    safeInternalPath(searchParams.get("redirect")) ||
    safeInternalPath(location.state?.from);
  const initialRole = normalizeRole(searchParams.get("role"));

  const { setUser } = useUser();
  const [step, setStep] = useState(1);
  const [role, setRole] = useState(initialRole);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
  });
  const [consent, setConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const selectedCard =
    ROLE_CARDS.find((card) => card.value === role) || ROLE_CARDS[0];
  const passwordScore = passwordScoreFor(formData.password);
  const strength = STRENGTH[passwordScore];

  const handleChange = (event) => {
    setError(null);
    setFieldErrors((current) => {
      if (!current[event.target.id]) return current;
      const next = { ...current };
      delete next[event.target.id];
      return next;
    });
    setFormData({
      ...formData,
      [event.target.id]: event.target.value,
    });
  };

  const changeStep = (nextStep) => {
    setShowPassword(false);
    setError(null);
    setStep(nextStep);
  };

  const handleDetailsSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateDetails(formData, consent);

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
        body: JSON.stringify({ ...formData, role }),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Sign up failed");
      }

      setUser(data);
      navigate(redirectParam || getRoleHome(data.role || role), {
        state: {
          welcome: { name: data.username || formData.username.trim() },
        },
      });
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const signInHref = redirectParam
    ? `/sign-in?redirect=${encodeURIComponent(redirectParam)}`
    : "/sign-in";

  return (
    <AuthShell
      title={step === 1 ? `Join ${BRAND.name}` : "Create your account"}
      subtitle={
        step === 1
          ? "First, tell us what you want to do."
          : `Signing up as ${roleLabel(role).toLowerCase()}.`
      }
      footer={
        <p className="text-slate-500">
          Already have an account?{" "}
          <Link
            to={signInHref}
            className="font-semibold text-brand-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <ol className="mb-5 flex items-center gap-2 text-xs font-semibold">
        <li
          className={`flex items-center gap-1.5 ${
            step === 1 ? "text-brand-700" : "text-slate-400"
          }`}
          aria-current={step === 1 ? "step" : undefined}
        >
          <span
            className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${
              step === 1 ? "bg-brand-600 text-white" : "bg-slate-200"
            }`}
          >
            1
          </span>
          Account type
        </li>
        <li className="h-px flex-1 bg-slate-200" aria-hidden="true" />
        <li
          className={`flex items-center gap-1.5 ${
            step === 2 ? "text-brand-700" : "text-slate-400"
          }`}
          aria-current={step === 2 ? "step" : undefined}
        >
          <span
            className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${
              step === 2 ? "bg-brand-600 text-white" : "bg-slate-200"
            }`}
          >
            2
          </span>
          Your details
        </li>
      </ol>

      {step === 1 ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            changeStep(2);
          }}
        >
          <fieldset>
            <legend className="sr-only">Choose your account type</legend>
            <div className="grid gap-2.5">
              {ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                const checked = role === card.value;
                return (
                  <label
                    key={card.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition focus-within:ring-2 focus-within:ring-brand-500/30 ${
                      checked
                        ? "border-brand-500 bg-brand-50/60"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={card.value}
                      checked={checked}
                      onChange={() => setRole(card.value)}
                      className="sr-only"
                    />
                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                        checked
                          ? "bg-brand-600 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">
                        {card.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                        {card.text}
                      </span>
                    </span>
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                        checked
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-slate-300"
                      }`}
                      aria-hidden="true"
                    >
                      {checked && <FaCheck className="text-[10px]" />}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <button type="submit" className="btn-primary mt-5 w-full py-3">
            Continue
            <FaArrowRight className="text-xs" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={handleDetailsSubmit} noValidate>
          <button
            type="button"
            onClick={() => changeStep(1)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-brand-700"
          >
            <FaArrowLeft className="text-xs" aria-hidden="true" />
            Back
          </button>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="min-w-0 text-sm text-slate-600">
              Signing up as{" "}
              <strong className="font-semibold text-slate-900">
                {selectedCard.title}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => changeStep(1)}
              className="shrink-0 text-xs font-semibold text-brand-700 hover:underline"
            >
              Change
            </button>
          </div>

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
              <p
                id="username-error"
                className="text-sm text-red-600"
                role="alert"
              >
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
                aria-describedby={
                  fieldErrors.email ? "email-error" : undefined
                }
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
                aria-describedby={`${
                  fieldErrors.password ? "password-error " : ""
                }password-hint`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id="password-error"
                className="text-sm text-red-600"
                role="alert"
              >
                {fieldErrors.password}
              </p>
            )}
            {formData.password ? (
              <div id="password-hint">
                <div className="flex gap-1" aria-hidden="true">
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={`h-1.5 flex-1 rounded-full ${
                        passwordScore >= level ? strength.tone : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500" aria-live="polite">
                  Password strength:{" "}
                  <span className="font-semibold text-slate-700">
                    {strength.label}
                  </span>
                  . Use 8+ characters with letters, numbers, and a symbol.
                </p>
              </div>
            ) : (
              <p id="password-hint" className="text-xs text-slate-500">
                Use 8+ characters with a mix of letters, numbers, and symbols.
              </p>
            )}
          </label>

          <div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => {
                  setConsent(event.target.checked);
                  setFieldErrors((current) => {
                    if (!current.consent) return current;
                    const next = { ...current };
                    delete next.consent;
                    return next;
                  });
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-600"
                aria-invalid={Boolean(fieldErrors.consent)}
                aria-describedby={
                  fieldErrors.consent ? "consent-error" : undefined
                }
              />
              <span>
                I agree to the terms of use and privacy policy, and to being
                contacted about my account.
              </span>
            </label>
            {fieldErrors.consent && (
              <p
                id="consent-error"
                className="mt-1 text-sm text-red-600"
                role="alert"
              >
                {fieldErrors.consent}
              </p>
            )}
          </div>

          <button
            disabled={loading}
            type="submit"
            className="btn-primary w-full py-3"
          >
            {loading ? "Creating account…" : "Create account"}
          </button>

          {error && (
            <p
              className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600"
              role="alert"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </AuthShell>
  );
};
