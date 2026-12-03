import { Link } from "react-router-dom";

export const NotFound = () => {
  return (
    <main className="max-w-2xl mx-auto p-6 py-16 text-center flex flex-col gap-4">
      <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        404
      </p>
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="text-slate-600">
        The page you are looking for does not exist or may have moved.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="bg-slate-700 text-white px-4 py-2 rounded-lg hover:bg-slate-800"
        >
          Back to listings
        </Link>
        <Link
          to="/about"
          className="border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50"
        >
          About this site
        </Link>
      </div>
    </main>
  );
};
