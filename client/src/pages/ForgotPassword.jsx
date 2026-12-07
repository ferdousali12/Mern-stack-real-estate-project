import { BRAND } from "../config/brand.js";
import { AuthShell } from "../components/AuthShell.jsx";
import { Link } from "react-router-dom";
import { FaEnvelope } from "react-icons/fa";

const resetSubject = encodeURIComponent("Password reset request");
const resetBody = encodeURIComponent(
  "Hi Aashiana team,\n\nI would like help resetting the password for my account.\n\nMy account email: \n",
);

export function ForgotPassword() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Password resets are handled by our support team right now."
      footer={
        <p className="text-slate-500">
          Remembered it?{" "}
          <Link
            to="/sign-in"
            className="font-semibold text-brand-700 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600">
        Email us from the address on your account and we will send you a
        time-limited reset link. You will not lose any saved homes or listings.
      </p>
      <a
        href={`mailto:${BRAND.supportEmail}?subject=${resetSubject}&body=${resetBody}`}
        className="btn-primary mt-5 w-full py-3"
      >
        <FaEnvelope aria-hidden="true" />
        Email support
      </a>
      <p className="mt-4 text-xs text-slate-400">
        Support: {BRAND.supportEmail}
      </p>
    </AuthShell>
  );
}
