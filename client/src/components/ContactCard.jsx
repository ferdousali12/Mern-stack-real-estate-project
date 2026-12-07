import { useState } from "react";
import {
  FaCheckCircle,
  FaEnvelope,
  FaGlobe,
  FaPhone,
  FaTimes,
  FaUserTie,
  FaWhatsapp,
} from "react-icons/fa";
import { RoleBadge } from "./RoleBadge.jsx";
import { BRAND } from "../config/brand.js";
import { useUser } from "../context/user-context.js";
import { formatDate } from "../utils/format.js";
import { friendlyErrorMessage } from "../utils/errors.js";

const digitsOnly = (value) => String(value || "").replace(/[^\d]/g, "");

const whatsappUrl = (phone, listing) => {
  const message = `Hi, I'm interested in "${listing.name}" on ${BRAND.name}: ${window.location.href}`;
  return `https://wa.me/${digitsOnly(phone)}?text=${encodeURIComponent(message)}`;
};

function InquiryDialog({ listing, onClose }) {
  const { user } = useUser();
  const [form, setForm] = useState({
    name: user?.username || "",
    phone: "",
    email: user?.email || "",
    message: `Hi, I'm interested in "${listing.name}". Is it still available?`,
    website: "",
  });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  const handleChange = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.id]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.phone.trim() || !form.message.trim()) {
      setError("Name, phone, and message are required.");
      return;
    }

    try {
      setStatus("sending");
      setError("");

      const res = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          listingId: listing._id,
          name: form.name,
          phone: form.phone,
          email: form.email,
          message: form.message,
          website: form.website,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not send your inquiry");
      }

      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(friendlyErrorMessage(err));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="inquiry-title"
              className="font-display text-xl font-bold text-slate-900"
            >
              Send an inquiry
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your message goes straight to the poster.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200"
            aria-label="Close inquiry form"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>

        {status === "sent" ? (
          <div className="mt-6 flex flex-col items-center rounded-2xl bg-brand-50 p-6 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white">
              <FaCheckCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 font-semibold text-brand-800">Inquiry sent</p>
            <p className="mt-1 text-sm text-brand-700">
              The poster will get back to you soon.
            </p>
            <button type="button" onClick={onClose} className="btn-primary mt-5">
              Done
            </button>
          </div>
        ) : (
          <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
            <label className="flex flex-col gap-1.5" htmlFor="name">
              <span className="field-label">Your name</span>
              <input
                id="name"
                className="field"
                value={form.name}
                onChange={handleChange}
                required
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5" htmlFor="phone">
                <span className="field-label">Phone</span>
                <input
                  id="phone"
                  type="tel"
                  className="field"
                  placeholder="+92 300 1234567"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </label>
              <label className="flex flex-col gap-1.5" htmlFor="email">
                <span className="field-label">Email (optional)</span>
                <input
                  id="email"
                  type="email"
                  className="field"
                  value={form.email}
                  onChange={handleChange}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5" htmlFor="message">
              <span className="field-label">Message</span>
              <textarea
                id="message"
                rows="4"
                className="field resize-none"
                value={form.message}
                onChange={handleChange}
                required
              />
            </label>

            {/* Honeypot: hidden from humans, tempting for bots. */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input
                id="website"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={handleChange}
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "sending"}
              className="btn-primary w-full"
            >
              <FaEnvelope aria-hidden="true" />
              {status === "sending" ? "Sending…" : "Send inquiry"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ContactCard({ listing, poster, className = "", compact = false }) {
  const [phone, setPhone] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [error, setError] = useState("");
  const [showInquiry, setShowInquiry] = useState(false);

  const posterName = poster?.username || "The poster";
  const languages = Array.isArray(poster?.languages)
    ? poster.languages.filter(Boolean)
    : [];

  const revealPhone = async () => {
    if (phone) return phone;

    try {
      setRevealing(true);
      setError("");

      const res = await fetch(`/api/listing/${listing._id}/reveal-phone`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not reveal the phone number");
      }

      setPhone(data.phone);
      return data.phone;
    } catch (err) {
      setError(friendlyErrorMessage(err));
      return "";
    } finally {
      setRevealing(false);
    }
  };

  const handleWhatsApp = async () => {
    const number = phone || (await revealPhone());
    if (!number) return;
    window.open(whatsappUrl(number, listing), "_blank", "noopener,noreferrer");
  };

  if (compact) {
    return (
      <>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={revealPhone}
            disabled={revealing || Boolean(phone)}
            className="btn-primary px-2 py-2.5 text-xs"
          >
            <FaPhone aria-hidden="true" />
            {phone ? (
              <a href={`tel:${phone}`} className="truncate hover:underline">
                Call
              </a>
            ) : revealing ? (
              "…"
            ) : (
              "Show phone"
            )}
          </button>
          <button
            type="button"
            onClick={handleWhatsApp}
            className="btn-secondary px-2 py-2.5 text-xs text-brand-700"
          >
            <FaWhatsapp aria-hidden="true" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => setShowInquiry(true)}
            className="btn-secondary px-2 py-2.5 text-xs"
          >
            <FaEnvelope aria-hidden="true" />
            Inquiry
          </button>
        </div>

        {error && (
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-600" role="alert">
            {error}
          </p>
        )}

        {showInquiry && (
          <InquiryDialog listing={listing} onClose={() => setShowInquiry(false)} />
        )}
      </>
    );
  }

  return (
    <div className={`card overflow-hidden ${className}`}>
      <div className="border-b border-slate-100 bg-gradient-to-br from-brand-50 to-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Listed by
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white">
            {posterName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2">
              <span className="truncate font-semibold text-slate-900">
                {posterName}
              </span>
              {poster?.role && <RoleBadge role={poster.role} />}
            </p>
            {poster?.agencyName && (
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500">
                <FaUserTie aria-hidden="true" />
                {poster.agencyName}
              </p>
            )}
          </div>
        </div>

        <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
          {poster?.memberSince && (
            <div className="flex items-center gap-1.5">
              <FaCheckCircle className="text-brand-600" aria-hidden="true" />
              Member since {formatDate(poster.memberSince)}
            </div>
          )}
          {languages.length > 0 && (
            <div className="flex items-start gap-1.5">
              <FaGlobe className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
              <span>Speaks {languages.join(", ")}</span>
            </div>
          )}
        </dl>
      </div>

      <div className="space-y-2 p-4">
        <button
          type="button"
          onClick={revealPhone}
          disabled={revealing || Boolean(phone)}
          className="btn-primary w-full"
        >
          <FaPhone aria-hidden="true" />
          {phone ? (
            <a href={`tel:${phone}`} className="hover:underline">
              {phone}
            </a>
          ) : revealing ? (
            "Revealing…"
          ) : (
            "Show phone"
          )}
        </button>

        <button
          type="button"
          onClick={handleWhatsApp}
          className="btn-secondary w-full text-brand-700"
        >
          <FaWhatsapp aria-hidden="true" />
          WhatsApp
        </button>

        <button
          type="button"
          onClick={() => setShowInquiry(true)}
          className="btn-secondary w-full"
        >
          <FaEnvelope aria-hidden="true" />
          Send inquiry
        </button>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600" role="alert">
            {error}
          </p>
        )}

        {!poster?.hasPhone && (
          <p className="px-1 text-xs text-slate-500">
            This poster has not added a phone number yet — send an inquiry
            instead.
          </p>
        )}
      </div>

      {showInquiry && (
        <InquiryDialog listing={listing} onClose={() => setShowInquiry(false)} />
      )}
    </div>
  );
}
