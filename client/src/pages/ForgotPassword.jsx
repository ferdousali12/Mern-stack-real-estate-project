import { useState } from "react";
import { AuthShell } from "../components/AuthShell.jsx";
import { Link } from "react-router-dom";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const requestReset = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (response.ok) setMessage(data.message);
      else setError(data.message);
    } catch {
      setError("We couldn’t send the request. Try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      courtyard
      title="Reset your password"
      subtitle="Enter your account email and we’ll send you a reset link."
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
      {message ? (
        <p className="rounded-xl bg-brand-50 px-3 py-3 text-sm text-brand-800" role="status">
          {message} Check your spam folder if the email doesn’t arrive.
        </p>
      ) : (
        <form onSubmit={requestReset} className="space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Email</span>
            <input
              className="field"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button className="btn-primary w-full py-3" disabled={sending}>
            {sending ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
