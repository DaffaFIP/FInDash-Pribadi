import { useState, useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import {
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCustomToken,
} from "firebase/auth";
import { LogOut, Settings2, Trash2 } from "lucide-react";

import { auth } from "../firebase";
import { isSuperuser } from "../utils/superuser";
import { isGuest } from "../utils/guest";
import { useFirestore } from "../context/FirestoreContext";
import SuccessModal from "./SuccessModal";
import DataExportImport from "./DataExportImport";
import MasterCategory from "./MasterCategory";
import ResetDataModal from "../components/ResetDataModal";
import Spinner from "../components/Spinner";

/* global __GUEST_ENABLED__ */

export default function Login() {
  const [errorMsg, setErrorMsg] = useState("");
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [photoWarning, setPhotoWarning] = useState("");

  const location = useLocation();
  const firestore = useFirestore();
  const expenseCount = firestore?.expense?.data?.length ?? 0;
  const incomeCount = firestore?.income?.data?.length ?? 0;
  const categoryCount = firestore?.mastercategory?.data?.length ?? 0;
  const isOnline = firestore?.isOnline ?? true;
  const deleteAllUserData = firestore?.deleteAllUserData;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setErrorMsg("");

    // Tanpa isLoading: Firebase baru melapor popup ditutup setelah ~8 detik,
    // selama itu tombol tidak boleh terkunci.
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
          "auth/user-disabled": "Akun ini telah dinonaktifkan.",
          "auth/account-exists-with-different-credential":
            "Email ini terdaftar dengan cara masuk lain. Hubungi developer.",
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

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 hover:bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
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
              {isLoading ? (
                <>
                  <Spinner size={16} />
                  Memproses...
                </>
              ) : (
                "Masuk sebagai Test User"
              )}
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
