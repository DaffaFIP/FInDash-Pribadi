import { Link, useLocation } from "react-router-dom";
import { Home, Plus, CalendarDays, BarChart3, User } from "lucide-react";

export default function MobileBottomNav({ user, onOpenQuickAdd }) {
  const location = useLocation();

  if (!user) return null;

  const isHomeActive =
    location.pathname === "/home" || location.pathname === "/";
  const isAnalyticsActive = location.pathname === "/analytics";
  const isCalendarActive = location.pathname === "/calendar";
  const isProfileActive = location.pathname === "/settings";

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden">
      <div className="relative border-t border-[#E4E6E1] dark:border-[#263530] bg-white/95 dark:bg-[#141D1A]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-lg shadow-slate-900/5">
        <div className="flex items-center justify-around px-2 h-16">
          {/* 1. Ringkasan */}
          <Link
            to="/home"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isHomeActive
                ? "text-green-700 dark:text-green-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <Home size={21} strokeWidth={isHomeActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Ringkasan</span>
          </Link>

          {/* 2. Kalender */}
          <Link
            to="/calendar"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isCalendarActive
                ? "text-green-700 dark:text-green-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <CalendarDays size={21} strokeWidth={isCalendarActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Kalender</span>
          </Link>

          {/* 3. Center FAB (+) Catat Cepat */}
          <div className="relative flex flex-1 items-center justify-center h-full">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              aria-label="Catat Transaksi Cepat"
              className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#F7F6F2] dark:border-[#0C1210] bg-green-700 text-white shadow-md shadow-green-900/25 transition-transform active:scale-90 hover:bg-green-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-600/40"
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>

          {/* 4. Analisis */}
          <Link
            to="/analytics"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isAnalyticsActive
                ? "text-green-700 dark:text-green-400 font-semibold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <BarChart3 size={21} strokeWidth={isAnalyticsActive ? 2.5 : 2} />
            <span className="text-[11px] leading-none">Analisis</span>
          </Link>

          {/* 5. Profil */}
          <Link
            to="/settings"
            className={`flex flex-col items-center justify-center gap-1 flex-1 h-full min-w-[48px] py-1 transition-colors active:scale-95 ${
              isProfileActive
                ? "text-green-700 dark:text-green-400 font-semibold"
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
