import { useState, useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCustomToken,
} from "firebase/auth";
import { KeyRound, LogOut, Settings2, Trash2 } from "lucide-react";

import { auth } from "../firebase";
import { isSuperuser } from "../utils/superuser";
import { isGuest } from "../utils/guest";
import { useFirestore } from "../context/FirestoreContext";
import ChangePassModal from "./ChangePassModal";
import SuccessModal from "./SuccessModal";
import DataExportImport from "./DataExportImport";
import MasterCategory from "./MasterCategory";
import ResetDataModal from "../components/ResetDataModal";
import Spinner from "../components/Spinner";

/* global __GUEST_ENABLED__ */

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isChangePwOpen, setIsChangePwOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [photoWarning, setPhotoWarning] = useState("");

  const location = useLocation();
  const firestore = useFirestore();
  const expenseCount = firestore?.expense?.data?.length ?? 0;
  const incomeCount = firestore?.income?.data?.length ?? 0;
  const categoryCount = firestore?.mastercategory?.data?.length ?? 0;
  const isOnline = firestore?.isOnline ?? true;
  const deleteAllUserData = firestore?.deleteAllUserData;

  const getLoginErrorMessage = (code) =>
    ({
      "auth/invalid-credential": "Email atau kata sandi salah.",
      "auth/invalid-email": "Format email tidak valid.",
      "auth/user-disabled": "Akun ini telah dinonaktifkan.",
      "auth/user-not-found": "Email belum terdaftar.",
      "auth/wrong-password": "Email atau kata sandi salah.",
      "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
    }[code] || "Gagal masuk. Periksa kembali email dan kata sandi Anda.");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg("");

    try {
      await signInWithEmailAndPassword(auth, email, password);
      setSuccessMsg("Berhasil masuk ke FinDash!");
      setShowSuccess(true);
    } catch (error) {
      setErrorMsg(getLoginErrorMessage(error.code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg("");

    // Tanpa isLoading: Firebase baru melapor popup ditutup setelah ~8 detik,
    // selama itu form tidak boleh terkunci.
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      setSuccessMsg("Berhasil masuk ke FinDash!");
      setShowSuccess(true);
    } catch (error) {
      if (
        error.code === "auth/popup-closed-by-user" ||
        error.code === "auth/cancelled-popup-request"
      ) {
        return;
      }
      setErrorMsg(
        {
          "auth/admin-restricted-operation": "Akun ini belum terdaftar.",
          "auth/popup-blocked":
            "Popup diblokir browser. Izinkan popup lalu coba lagi.",
        }[error.code] ?? "Gagal masuk dengan Google. Coba lagi."
      );
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    setErrorMsg("");
    const fallback = "Gagal masuk sebagai Test User. Coba lagi.";

    try {
      const res = await fetch("/api/guest-login", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setErrorMsg(data.error || fallback);
        return;
      }
      await signInWithCustomToken(auth, data.token);
      setSuccessMsg("Berhasil masuk ke FinDash!");
      setShowSuccess(true);
    } catch {
      setErrorMsg(fallback);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      await signOut(auth);
      setSuccessMsg("Berhasil keluar dari akun.");
      setShowSuccess(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetAllData = async (deletePhotos) => {
    if (!deleteAllUserData) return;
    const summary = await deleteAllUserData({ deletePhotos });
    setIsResetOpen(false);
    const counts = `${summary.expense} pengeluaran, ${summary.income} pemasukan, ${summary.mastercategory} kategori`;
    if (summary.photosFailed) {
      setPhotoWarning(`Data sudah dihapus (${counts}), tetapi foto struk gagal dihapus.`);
    } else {
      setSuccessMsg(`Seluruh data berhasil dihapus (${counts}).`);
      setShowSuccess(true);
    }
  };

  if (user && location.pathname === "/login") {
    return <Navigate to="/home" replace />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Masuk ke FinDash
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Kelola buku kas dan pos anggaran pribadi Anda.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 pr-11 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-green-700 dark:hover:text-green-400 transition"
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-green-700 hover:bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Spinner size={16} />
                  Memproses...
                </span>
              ) : (
                "Masuk"
              )}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
            <span className="h-px flex-1 bg-[#E4E6E1] dark:bg-[#263530]" />
            atau
            <span className="h-px flex-1 bg-[#E4E6E1] dark:bg-[#263530]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Masuk dengan Google
          </button>

          {__GUEST_ENABLED__ && (
            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={isLoading}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Masuk sebagai Test User
            </button>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-center text-sm font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}
        </div>

        <SuccessModal
          isOpen={showSuccess}
          onClose={() => setShowSuccess(false)}
          message={successMsg}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        Pengaturan
      </h1>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kiri: Akun */}
        <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Akun
            </h2>

            <div className="flex items-center gap-3.5 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#CFE3D6] dark:border-green-800/60 bg-[#E8F3EC] dark:bg-green-950/60 font-bold text-base text-green-800 dark:text-green-300">
                {user.email?.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {user.email}
                </p>
              </div>
            </div>

            {isGuest(user) && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ini akun demo bersama. Jangan masukkan data pribadi.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E4E6E1] dark:border-[#263530]">
            {!isGuest(user) && user.providerData.some((p) => p.providerId === "password") && (
              <button
                type="button"
                onClick={() => setIsChangePwOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition"
              >
                <KeyRound size={16} />
                Ubah Kata Sandi
              </button>
            )}

            {isSuperuser(user) && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition"
              >
                <Settings2 size={16} />
                Master Config AI
              </Link>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoading}
              className="ml-auto inline-flex items-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600 dark:hover:border-rose-800 dark:hover:text-rose-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Spinner size={16} />
                  Keluar...
                </>
              ) : (
                <>
                  <LogOut size={16} />
                  Keluar
                </>
              )}
            </button>
          </div>
        </section>

        {/* Kanan: Manajemen Data & Zona Berbahaya */}
        <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 space-y-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Manajemen Data
          </h2>

          <DataExportImport
            user={user}
            onSuccess={(msg) => {
              setErrorMsg("");
              setSuccessMsg(msg);
              setShowSuccess(true);
            }}
            onError={(msg) => setErrorMsg(msg)}
          />

          {!isGuest(user) && (
            <div className="border-t border-[#E4E6E1] dark:border-[#263530] pt-5">
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                    Zona Berbahaya
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Menghapus seluruh catatan pengeluaran, pemasukan, dan master
                    kategori milik akun ini secara permanen.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsResetOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition"
                >
                  <Trash2 size={15} />
                  Hapus Seluruh Data
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <MasterCategory
        onSuccess={(msg) => {
          setSuccessMsg(msg);
          setShowSuccess(true);
        }}
      />

      <ChangePassModal
        isOpen={isChangePwOpen}
        onClose={() => setIsChangePwOpen(false)}
        user={auth.currentUser}
        onSuccess={(msg) => {
          setSuccessMsg(msg);
          setShowSuccess(true);
          setIsChangePwOpen(false);
        }}
      />

      <ResetDataModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        userEmail={user.email || ""}
        counts={{
          expense: expenseCount,
          income: incomeCount,
          mastercategory: categoryCount,
        }}
        isOnline={isOnline}
        onConfirm={handleResetAllData}
      />

      <SuccessModal
        isOpen={showSuccess}
        onClose={() => setShowSuccess(false)}
        message={successMsg}
      />

      <SuccessModal
        isOpen={Boolean(photoWarning)}
        onClose={() => setPhotoWarning("")}
        message={photoWarning}
        warning
      />
    </div>
  );
}
