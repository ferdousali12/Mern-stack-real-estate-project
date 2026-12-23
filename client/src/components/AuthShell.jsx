import {
  FaCheckCircle,
  FaShieldAlt,
  FaStar,
} from "react-icons/fa";
import { Logo } from "./Logo.jsx";

const highlights = [
  {
    icon: FaCheckCircle,
    title: "Browse with confidence",
    text: "Clear pricing, real locations, and detailed property information.",
  },
  {
    icon: FaShieldAlt,
    title: "Secure accounts",
    text: "Your session is protected with an httpOnly cookie and role checks.",
  },
  {
    icon: FaStar,
    title: "Built for owners & agents",
    text: "Publish rentals or sales and manage every listing from one profile.",
  },
];

export function AuthShell({ title, subtitle, children, footer, courtyard = false }) {
  if (courtyard) {
    return (
      <div className="marketplace buyer-auth mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <div className="buyer-auth-photo" aria-hidden="true" />
        <section className="buyer-auth-panel" aria-labelledby="auth-title">
          <h1 id="auth-title" className="buyer-title">{title}</h1>
          {subtitle && <p className="market-muted mt-2 text-sm leading-relaxed">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="buyer-auth-footer mt-5 text-sm">{footer}</div>}
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:items-center lg:py-16">
      <aside className="relative hidden overflow-hidden rounded-3xl bg-slate-950 p-10 text-white lg:block xl:p-12">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(16,185,129,0.2),transparent_50%)]" />
        </div>

        <div className="relative">
          <Logo to="/" size="lg" tone="light" />

          <h2 className="mt-12 max-w-sm font-display text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
            Your next chapter starts with the right address.
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
            Join a marketplace built for buyers, owners, and agents — with
            transparent pricing and listings that respect your time.
          </p>

          <ul className="mt-10 space-y-5">
            {highlights.map(({ icon: Icon, title: itemTitle, text }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 text-brand-300">
                  <Icon aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{itemTitle}</p>
                  <p className="mt-0.5 text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="mx-auto w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm">{footer}</div>}
      </div>
    </div>
  );
}
