import {
  FaArrowRight,
  FaCheckCircle,
  FaHandshake,
  FaHome,
  FaSearch,
  FaShieldAlt,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { BRAND } from "../config/brand.js";

const values = [
  {
    icon: FaSearch,
    title: "Search that respects your time",
    text: "Filter by city, price, beds, features, and distance from your location — then compare results in the currency you think in.",
  },
  {
    icon: FaHome,
    title: "Listings with real detail",
    text: "Every property includes a structured location, map pin, property kind, furnishing, amenities, and transparent pricing.",
  },
  {
    icon: FaShieldAlt,
    title: "Safe, role-aware accounts",
    text: "Buyers browse, owners publish rentals, agents publish rentals and sales, and admins keep the marketplace healthy.",
  },
  {
    icon: FaHandshake,
    title: "Built for local markets",
    text: "Support for PKR, AED, and other currencies — including lakh and crore wording where it feels natural.",
  },
];

export const About = () => {
  return (
    <div className="marketplace courtyard-about mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <section className="workspace-header courtyard-about-hero">
        <div className="max-w-2xl">
          <p className="market-muted text-sm font-semibold">About {BRAND.name}</p>
          <h1 className="buyer-title mt-3">
            A simpler way to find, list, and compare property.
          </h1>
          <p className="mt-4 text-sm leading-relaxed market-muted sm:text-base">
            Find a home to rent or buy, list a property, or connect with a local service provider.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/" className="btn-primary">
              Browse listings
              <FaArrowRight className="text-xs" aria-hidden="true" />
            </Link>
            <Link
              to="/sign-up"
              className="btn-secondary"
            >
              Create an account
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-5 sm:grid-cols-2">
        {values.map(({ icon: Icon, title, text }) => (
          <article key={title} className="card p-6">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">{text}</p>
          </article>
        ))}
      </section>

      <section className="card mt-10 grid gap-8 p-6 sm:p-8 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Everything is included, no surprises.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            The app handles authentication, role-based access, listing CRUD,
            advanced filters, currency conversion, geocoding, maps, and profile
            management — with a clean, responsive interface.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            "Verified auth cookies",
            "Role-based access",
            "Map & radius search",
            "Multi-currency pricing",
            "Image galleries",
            "Admin user management",
          ].map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700"
            >
              <FaCheckCircle className="shrink-0 text-brand-600" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
