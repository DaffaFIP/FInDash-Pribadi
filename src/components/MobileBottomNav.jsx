import { Link, useLocation } from "react-router-dom";
import { Home, Plus, CalendarDays, BarChart3, User } from "lucide-react";

export default function MobileBottomNav({ onOpenQuickAdd }) {
  const location = useLocation();

  const isHomeActive =
    location.pathname === "/home" || location.pathname === "/";

  const isAnalyticsActive = location.pathname === "/analytics";

  const isCalendarActive = location.pathname === "/calendar";
  const isProfileActive = location.pathname === "/login";

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden">
      <div className="relative border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-lg shadow-slate-900/5">
        <div className="flex items-center justify-around px-2 h-16">

          {/* 1. Home */}
          <Link
            to="/home"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isHomeActive
                ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <Home size={21} strokeWidth={isHomeActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Home</span>
          </Link>

          {/* 2. Calendar */}
          <Link
            to="/calendar"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isCalendarActive
                ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <CalendarDays size={21} strokeWidth={isCalendarActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Kalender</span>
          </Link>

          {/* 3. Center FAB (+) Quick Add */}
          <div className="relative flex flex-1 items-center justify-center h-full">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              aria-label="Catat Transaksi Cepat"
              className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-full border-4 border-white dark:border-slate-900 bg-indigo-600 text-white shadow-md shadow-indigo-600/30 transition-transform active:scale-90 hover:bg-indigo-700 focus:outline-none"
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>

          {/* 4. Analytics */}
          <Link
            to="/analytics"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isAnalyticsActive
                ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <BarChart3 size={21} strokeWidth={isAnalyticsActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Analisis</span>
          </Link>

          {/* 5. Profile */}
          <Link
            to="/login"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isProfileActive
                ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <User size={21} strokeWidth={isProfileActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Profil</span>
          </Link>

        </div>
      </div>
    </nav>
  );
}
