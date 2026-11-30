import { useState, useEffect, useRef } from "react";
import {
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";
import Spinner from "../components/Spinner";
import useModalA11y from "../hooks/useModalA11y";

export default function ChangePassModal({ isOpen, onClose, user, onSuccess }) {
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isClosing, setIsClosing] = useState(false);
  const prevOpen = useRef(isOpen);
  const { modalRef, handleBackdropClick } = useModalA11y(isOpen, onClose);

  useEffect(() => {
    if (prevOpen.current && !isOpen) {
      setIsClosing(true);
      const timer = setTimeout(() => setIsClosing(false), 300);
      return () => clearTimeout(timer);
    }
    prevOpen.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setError("");
    }
  }, [isOpen]);

  if (!isOpen && !isClosing) return null;

  const getChangePwErrorMessage = (err) => {
    const code = err?.code;
    if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
      return "Kata sandi saat ini salah.";
    }
    if (code === "auth/weak-password") {
      return "Kata sandi baru terlalu lemah (minimal 6 karakter).";
    }
    if (code === "auth/requires-recent-login") {
      return "Sesi login sudah terlalu lama. Silakan keluar lalu masuk kembali.";
    }
    return err?.message || "Gagal memperbarui kata sandi.";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (newPw !== confirmPw) {
      setError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    if (newPw.length < 6) {
      setError("Kata sandi baru minimal 6 karakter.");
      return;
    }

    setLoading(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPw);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPw);
      onSuccess("Kata sandi berhasil diperbarui.");
    } catch (err) {
      setError(getChangePwErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        @keyframes popup {
          0% { transform: scale(0.92); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-popup { animation: popup 0.2s ease-out; }

        @keyframes popup-close {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(0.92); opacity: 0; }
        }
        .animate-popup-close { animation: popup-close 0.2s ease-in forwards; }

        @keyframes fade-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
      `}</style>

      <div
        onClick={handleBackdropClick}
        className={`fixed inset-0 z-50 flex ${isClosing ? "" : "animate-fade-in"} items-center justify-center bg-black/50 p-4`}
      >
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-pw-title"
          tabIndex={-1}
          className={`${isClosing ? "animate-popup-close" : "animate-popup"} w-full max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 shadow-xl outline-none`}
        >
          <h2
            id="change-pw-title"
            className="mb-4 text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            Ubah Kata Sandi
          </h2>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-sm text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <input
              type="password"
              placeholder="Kata sandi saat ini"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              required
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20"
            />
            <input
              type="password"
              placeholder="Kata sandi baru (min. 6 karakter)"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20"
            />
            <input
              type="password"
              placeholder="Konfirmasi kata sandi baru"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              required
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-green-700 hover:bg-green-800 px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-50"
              >
                {loading && <Spinner size={16} />}
                {loading ? "Memperbarui..." : "Perbarui Kata Sandi"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
