import { FaArrowLeft, FaCompass, FaHome } from "react-icons/fa";
import { Link } from "react-router-dom";

export const NotFound = () => {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <FaCompass className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="mt-5 text-sm font-bold uppercase tracking-[0.2em] text-slate-400">
        404
      </p>
      <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
        This page has moved
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
        The page you are looking for does not exist, or the listing may have
        been removed by its owner.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          <FaArrowLeft aria-hidden="true" />
          Back to listings
        </Link>
        <Link to="/about" className="btn-secondary">
          <FaHome aria-hidden="true" />
          About this site
        </Link>
      </div>
    </div>
  );
};
