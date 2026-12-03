import { Component } from "react";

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
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border rounded-lg p-6 text-center flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="text-slate-600">
            The page ran into an unexpected problem. Your data is safe — try
            reloading, or head back to the homepage.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="bg-slate-700 text-white px-4 py-2 rounded-lg hover:bg-slate-800"
            >
              Reload page
            </button>
            <a
              href="/"
              className="border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50"
            >
              Go to homepage
            </a>
          </div>
        </div>
      </main>
    );
  }
}
