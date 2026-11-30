import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] dark:bg-[#0C1210] p-6">
          <div className="max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 text-center shadow-sm">
            <h2 className="mb-2 text-xl font-bold text-slate-900 dark:text-slate-100">
              Terjadi Kesalahan
            </h2>
            <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
              Halaman mengalami gangguan tak terduga. Silakan muat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 transition cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
