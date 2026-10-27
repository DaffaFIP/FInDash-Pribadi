import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from 'react-router-dom'

import Home from './pages/Home'
import AddData from './pages/AddData'
import Login from './pages/Login'
import AIChat from './pages/AIChat'
import Calendar from './pages/Calendar'
import Analytics from './pages/Analytics'
import ProtectedRoute from "./pages/ProtectedRoute";
import ErrorBoundary from "./pages/ErrorBoundary";
import { FirestoreProvider, useFirestore } from "./context/FirestoreContext";
import MobileBottomNav from './components/MobileBottomNav'
import QuickAddSheet from './components/QuickAddSheet'
import SuccessModal from './pages/SuccessModal'
import { Sparkles } from 'lucide-react'

import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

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
  const { isOnline, expense, income } = useFirestore();
  const pending = (expense.data || []).filter((d) => d._pending).length +
    (income.data || []).filter((d) => d._pending).length;

  if (!isOnline) {
    return (
      <div className="bg-amber-400 px-4 py-2 text-center text-sm font-medium text-amber-900">
        Offline — showing {expense.fromCache ? "cached" : "live"} data
        {pending > 0 && ` (${pending} pending)`}
      </div>
    );
  }
  return null;
}

function MobileHeader({ user }) {
  const location = useLocation();

  const titleMap = {
    "/home": "Dashboard",
    "/adddata": "Tambah Transaksi",
    "/calendar": "Kalender",
    "/analytics": "Analisis",
    "/ai": "AI Assistant",
    "/login": "Profil",
  };

  const title = titleMap[location.pathname] || "FinDash";

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 backdrop-blur-md md:hidden sticky top-0 z-30">
      <Link to="/home" className="flex items-center gap-2">
        <span className="text-base font-bold tracking-tight text-indigo-600 dark:text-indigo-400">
          FinDash
        </span>
        <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
          / {title}
        </span>
      </Link>

      <div className="flex items-center gap-1.5">
        {user && (
          <Link
            to="/ai"
            aria-label="AI Assistant"
            className="flex h-10 w-10 items-center justify-center rounded-full text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 transition active:scale-95"
            title="Tanya AI Assistant"
          >
            <Sparkles size={20} />
          </Link>
        )}

        {user ? (
          <Link
            to="/login"
            aria-label="Profil Akun"
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white shadow-xs">
              {user.email?.charAt(0).toUpperCase()}
            </span>
          </Link>
        ) : (
          <Link
            to="/login"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs"
          >
            Masuk
          </Link>
        )}
      </div>
    </header>
  );
}

function DesktopCalendarLink() {
  const location = useLocation();
  const isActive = location.pathname === "/calendar";

  return (
    <Link
      to="/calendar"
      className={`text-sm font-medium transition sm:text-base ${
        isActive
          ? "text-indigo-600 dark:text-indigo-400"
          : "text-slate-700 dark:text-slate-300 hover:text-indigo-600"
      }`}
    >
      Calendar
    </Link>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showNavbar, setShowNavbar] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [showToast, setShowToast] = useState(false);

  const handleQuickSaved = () => {
    setToastMsg("Transaksi berhasil disimpan");
    setShowToast(true);
  };

  // check firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);


  useEffect(() => {
    let lastScrollY = window.scrollY;
    const handleScroll = () => {
      setShowNavbar(window.scrollY < 10 || window.scrollY < lastScrollY);
      lastScrollY = window.scrollY;
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-5">

          {/* spinner */}
          <div className="relative">
            <div className="h-12 w-12 rounded-full border-4 border-slate-200 dark:border-slate-700"></div>

            <div className="absolute inset-0 h-12 w-12 animate-spin rounded-full border-4 border-transparent border-t-slate-700 dark:border-t-slate-300"></div>
          </div>

          {/* text */}
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Loading application
            </p>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Please wait a moment...
            </p>
          </div>

        </div>
      </div>
    );
  }



  return (
    <BrowserRouter>
      <FirestoreProvider user={user}>
      <div className="flex min-h-screen flex-col">

      <nav
        className={`
  hidden md:flex
  sticky top-0 z-50
  border-b
  bg-white/80 dark:bg-slate-900/80
  backdrop-blur dark:backdrop-blur
  transition-transform
  duration-300
  ${showNavbar
            ? "translate-y-0"
            : "-translate-y-full"
          }
`}
      >
        <div className="flex w-full flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">

          {/* Logo */}
          <Link
            to="/home"
            className="text-xl font-bold text-indigo-600 sm:text-2xl"
          >
            FinanceApp
          </Link>

          {/* Menu */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">

            <Link
              to="/home"
              className="text-sm font-medium text-slate-700 dark:text-slate-300 transition hover:text-indigo-600 sm:text-base"
            >
              Home
            </Link>

            <DesktopCalendarLink />

            <Link
              to="/analytics"
              className="text-sm font-medium text-slate-700 dark:text-slate-300 transition hover:text-indigo-600 sm:text-base"
            >
              Analisis
            </Link>

            <Link
              to="/adddata"
              className="text-sm font-medium text-slate-700 dark:text-slate-300 transition hover:text-indigo-600 sm:text-base"
            >
              Add Data
            </Link>

            <Link to="/ai" className="text-sm font-medium text-slate-700 dark:text-slate-300 transition hover:text-indigo-600 sm:text-base" > AI Assistant </Link>

            <Link
              to="/login"
              className="max-w-[140px] truncate rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 transition hover:bg-slate-200 dark:hover:bg-slate-700 sm:max-w-none sm:px-4 sm:text-sm"
            >
              {user ? user.email : "Login"}
            </Link>

          </div>
        </div>
      </nav>

      <MobileHeader user={user} />

      <StatusBanner />

      <main className="flex-1 pb-20 md:pb-0">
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

      <div className="hidden md:block border-t dark:border-slate-700 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
        <a
          href="https://daffafip.my.id"
        >
          © {new Date().getFullYear()} Daffa Faadihilah
        </a>
      </div>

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
