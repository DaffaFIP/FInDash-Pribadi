import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Sparkles, Sun, Moon, Plus } from "lucide-react";

import Home from "./pages/Home";
import AddData from "./pages/AddData";
import Login from "./pages/Login";
import AIChat from "./pages/AIChat";
import Calendar from "./pages/Calendar";
import Analytics from "./pages/Analytics";
import ProtectedRoute from "./pages/ProtectedRoute";
import ErrorBoundary from "./pages/ErrorBoundary";
import SuccessModal from "./pages/SuccessModal";
import MobileBottomNav from "./components/MobileBottomNav";
import QuickAddSheet from "./components/QuickAddSheet";
import { FirestoreProvider, useFirestore } from "./context/FirestoreContext";
import { useTheme } from "./context/ThemeContext";
import { auth } from "./firebase";

const DESKTOP_NAV_ITEMS = [
  { to: "/home", label: "Ringkasan", matchPaths: ["/", "/home"] },
  { to: "/calendar", label: "Kalender", matchPaths: ["/calendar"] },
  { to: "/analytics", label: "Analisis", matchPaths: ["/analytics"] },
  { to: "/adddata", label: "Tambah Data", matchPaths: ["/adddata"] },
  { to: "/ai", label: "Asisten AI", matchPaths: ["/ai"] },
];

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 767px)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}

function IndexRedirect() {
  const isMobile = useIsMobile();
  return <Navigate to={isMobile ? "/home" : "/adddata"} replace />;
}

function StatusBanner() {
  const { isOnline, expense, income, pendingWrites } = useFirestore();
  const pending =
    typeof pendingWrites === "number"
      ? pendingWrites
      : (expense.data || []).filter((d) => d._pending).length +
        (income.data || []).filter((d) => d._pending).length;

  if (!isOnline) {
    return (
      <div className="bg-amber-400 px-4 py-2 text-center text-sm font-medium text-amber-950">
        Mode offline — menampilkan data {expense.fromCache ? "cache" : "lokal"}
        {pending > 0 && ` (${pending} menunggu sinkronisasi)`}
      </div>
    );
  }
  return null;
}

function DesktopTopBar({ user, onOpenQuickAdd }) {
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const themeLabel = isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  return (
    <header className="hidden md:block sticky top-0 z-40 border-b border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/95 dark:bg-[#0C1210]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        {/* Kiri: Brand Identity */}
        <Link to="/home" className="flex items-center gap-3 shrink-0 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#CFE3D6] bg-[#E8F3EC] text-sm font-bold text-green-800 dark:border-green-800/60 dark:bg-green-950/60 dark:text-green-300 transition group-hover:border-green-600/60">
            FD
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold leading-tight text-slate-900 dark:text-slate-100">
              FinDash
            </span>
            <span className="font-mono text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              Buku Kas Pribadi
            </span>
          </div>
        </Link>

        {/* Tengah: Pill Navigation */}
        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-1 rounded-full border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-1"
        >
          {DESKTOP_NAV_ITEMS.map((item) => {
            const isActive = item.matchPaths.includes(location.pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  isActive
                    ? "rounded-full bg-[#E8F3EC] dark:bg-green-950/70 px-3.5 py-1.5 text-xs lg:text-sm font-semibold text-green-800 dark:text-green-300 whitespace-nowrap transition"
                    : "rounded-full px-3.5 py-1.5 text-xs lg:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap transition"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Kanan: Quick Add, Theme Toggle, & Profil */}
        <div className="flex items-center gap-2 shrink-0">
          {user && (
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="inline-flex items-center gap-1 rounded-xl bg-green-700 hover:bg-green-800 px-3 py-2 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600/40"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Catat</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] text-slate-700 dark:text-slate-200 hover:border-green-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600/40 transition cursor-pointer"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <Link
            to="/login"
            className="max-w-[150px] truncate rounded-full border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-green-600 transition"
            title={user ? user.email : "Masuk"}
          >
            {user ? user.email : "Masuk"}
          </Link>
        </div>
      </div>
    </header>
  );
}

function MobileHeader({ user }) {
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const themeLabel = isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  const titleMap = {
    "/home": "Ringkasan",
    "/adddata": "Tambah Data",
    "/calendar": "Kalender",
    "/analytics": "Analisis",
    "/ai": "Asisten AI",
    "/login": "Admin & Akun",
  };

  const title = titleMap[location.pathname] || "FinDash";

  return (
    <header className="flex h-14 items-center justify-between border-b border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/95 dark:bg-[#0C1210]/95 px-4 backdrop-blur-sm md:hidden sticky top-0 z-30">
      <Link to="/home" className="flex items-center gap-2">
        <span className="text-base font-bold tracking-tight text-green-700 dark:text-green-400">
          FinDash
        </span>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          / {title}
        </span>
      </Link>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] text-slate-700 dark:text-slate-200 hover:border-green-600 transition active:scale-95"
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {user && (
          <Link
            to="/ai"
            aria-label="Asisten AI"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-green-700 dark:text-green-400 hover:bg-[#E8F3EC] dark:hover:bg-green-950/60 transition active:scale-95"
            title="Tanya Asisten AI"
          >
            <Sparkles size={19} />
          </Link>
        )}

        {user ? (
          <Link
            to="/login"
            aria-label="Profil Akun"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-200/60 dark:hover:bg-[#1B2622] transition active:scale-95"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-700 text-xs font-bold text-white shadow-xs">
              {user.email?.charAt(0).toUpperCase()}
            </span>
          </Link>
        ) : (
          <Link
            to="/login"
            className="rounded-lg bg-green-700 hover:bg-green-800 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition"
          >
            Masuk
          </Link>
        )}
      </div>
    </header>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [showToast, setShowToast] = useState(false);

  const handleQuickSaved = () => {
    setToastMsg("Transaksi berhasil disimpan");
    setShowToast(true);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] dark:bg-[#0C1210]">
        <div className="flex flex-col items-center gap-5">
          <div className="relative">
            <div className="h-12 w-12 rounded-full border-4 border-[#E4E6E1] dark:border-[#263530]"></div>
            <div className="absolute inset-0 h-12 w-12 animate-spin rounded-full border-4 border-transparent border-t-green-700 dark:border-t-green-400"></div>
          </div>

          <div className="text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Memuat aplikasi
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Mohon tunggu sebentar...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <FirestoreProvider user={user}>
        <div className="flex min-h-screen flex-col bg-[#F7F6F2] text-slate-900 dark:bg-[#0C1210] dark:text-slate-100">
          <DesktopTopBar
            user={user}
            onOpenQuickAdd={() => setQuickAddOpen(true)}
          />

          <MobileHeader user={user} />

          <StatusBanner />

          <main className="flex-1 bg-[#F7F6F2] dark:bg-[#0C1210] pb-20 md:pb-8">
            <ErrorBoundary>
              <Routes>
                <Route
                  path="/"
                  element={
                    <ProtectedRoute user={user}>
                      <IndexRedirect />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/home"
                  element={
                    <ProtectedRoute user={user}>
                      <Home user={user} />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/adddata"
                  element={
                    <ProtectedRoute user={user}>
                      <AddData />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/calendar"
                  element={
                    <ProtectedRoute user={user}>
                      <Calendar />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute user={user}>
                      <Analytics />
                    </ProtectedRoute>
                  }
                />

                <Route path="/login" element={<Login />} />

                <Route
                  path="/ai"
                  element={
                    <ProtectedRoute user={user}>
                      <AIChat user={user} />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </ErrorBoundary>
          </main>

          <footer className="hidden md:block border-t border-[#E4E6E1] dark:border-[#263530] py-4 text-center text-sm text-slate-500 dark:text-slate-400">
            <a
              href="https://daffafip.my.id"
              className="hover:text-green-700 dark:hover:text-green-400 transition"
            >
              © {new Date().getFullYear()} Daffa Faadihilah
            </a>
          </footer>

          <MobileBottomNav onOpenQuickAdd={() => setQuickAddOpen(true)} />
          <QuickAddSheet
            isOpen={quickAddOpen}
            onClose={() => setQuickAddOpen(false)}
            onSaved={handleQuickSaved}
          />
          <SuccessModal
            isOpen={showToast}
            onClose={() => setShowToast(false)}
            message={toastMsg}
          />
        </div>
      </FirestoreProvider>
    </BrowserRouter>
  );
}
