import { Component } from "react";
import { FaExclamationTriangle, FaRedo, FaHome } from "react-icons/fa";

export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="card w-full max-w-md p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-500">
            <FaExclamationTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            The page ran into an unexpected problem. Your data is safe — try
            reloading, or head back to the homepage.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary"
            >
              <FaRedo aria-hidden="true" />
              Reload page
            </button>
            <a href="/" className="btn-secondary">
              <FaHome aria-hidden="true" />
              Go to homepage
            </a>
          </div>
        </div>
      </main>
    );
  }
}
