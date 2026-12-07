import { Link } from "react-router-dom";
import { FaEnvelope, FaHome, FaMapMarkerAlt, FaPhone } from "react-icons/fa";

const CONTACT_EMAIL =
  import.meta.env.VITE_CONTACT_EMAIL || "hello@ferdousestate.com";
const CONTACT_PHONE = import.meta.env.VITE_CONTACT_PHONE || "+920000000000";
const CONTACT_PHONE_DISPLAY =
  import.meta.env.VITE_CONTACT_PHONE_DISPLAY || "+92 000 0000000";
const CONTACT_LOCATION =
  import.meta.env.VITE_CONTACT_LOCATION ||
  "Peshawar, Khyber Pakhtunkhwa, Pakistan";

const linkGroups = [
  {
    title: "Explore",
    links: [
      { to: "/", label: "Browse listings" },
      { to: "/?type=rent", label: "Homes for rent" },
      { to: "/?type=sale", label: "Homes for sale" },
      { to: "/about", label: "About us" },
    ],
  },
  {
    title: "Account",
    links: [
      { to: "/sign-in", label: "Sign in" },
      { to: "/sign-up", label: "Create an account" },
      { to: "/profile", label: "My profile" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
              <FaHome aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              Ferdous<span className="text-brand-600">Estate</span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
            A modern property marketplace for rentals and sales. Browse with
            confidence, compare in your currency, and list your home in minutes.
          </p>
        </div>

        {linkGroups.map((group) => (
          <div key={group.title}>
            <h2 className="text-sm font-semibold text-slate-900">
              {group.title}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {group.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-slate-500 transition hover:text-brand-700"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h2 className="text-sm font-semibold text-slate-900">Get in touch</h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-500">
            <li className="flex items-start gap-2.5">
              <FaMapMarkerAlt className="mt-0.5 text-brand-600" aria-hidden="true" />
              {CONTACT_LOCATION}
            </li>
            <li className="flex items-center gap-2.5">
              <FaEnvelope className="text-brand-600" aria-hidden="true" />
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="transition hover:text-brand-700"
              >
                {CONTACT_EMAIL}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <FaPhone className="text-brand-600" aria-hidden="true" />
              <a href={`tel:${CONTACT_PHONE}`} className="transition hover:text-brand-700">
                {CONTACT_PHONE_DISPLAY}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p>
            &copy; {new Date().getFullYear()} Ferdous Estate. All rights
            reserved.
          </p>
          <p>Built with the MERN stack.</p>
        </div>
      </div>
    </footer>
  );
}
