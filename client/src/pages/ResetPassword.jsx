import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthShell } from "../components/AuthShell.jsx";
import { useUser } from "../context/user-context.js";

const RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function ResetPassword() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { setUser } = useUser();
  const token = new URLSearchParams(hash.slice(1)).get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const validToken = RESET_TOKEN_PATTERN.test(token);

  const savePassword = async (event) => {
    event.preventDefault();
    if (password !== confirmation) {
      setError("The passwords don’t match.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Choose a password that is at most 72 bytes.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.message);
        return;
      }
      setUser(null);
      navigate("/sign-in", { replace: true, state: { passwordReset: true } });
    } catch {
      setError("We couldn’t save your password. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthShell
      courtyard
      title="Choose a new password"
      subtitle={validToken ? "Use at least 6 characters." : undefined}
      footer={
        <Link to="/forgot-password" className="font-semibold text-brand-700 hover:underline">
          Request a new reset link
        </Link>
      }
    >
      {validToken ? (
        <form onSubmit={savePassword} className="space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">New password</span>
            <input
              className="field"
              type="password"
              autoComplete="new-password"
              minLength={6}
              maxLength={72}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Confirm new password</span>
            <input
              className="field"
              type="password"
              autoComplete="new-password"
              minLength={6}
              maxLength={72}
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button className="btn-primary w-full py-3" disabled={saving}>
            {saving ? "Saving…" : "Reset password"}
          </button>
        </form>
      ) : (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          This reset link is missing or invalid.
        </p>
      )}
    </AuthShell>
  );
}
