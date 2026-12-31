import { useEffect, useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import Spinner from "./Spinner";
import useModalA11y from "../hooks/useModalA11y";

export default function ResetDataModal({
  isOpen,
  onClose,
  userEmail,
  counts,
  isOnline,
  onConfirm,
}) {
  const [confirmInput, setConfirmInput] = useState("");
  const [deletePhotos, setDeletePhotos] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { modalRef, handleBackdropClick } = useModalA11y(isOpen, () => {
    if (!submitting) onClose();
  });

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConfirmInput("");
      setDeletePhotos(true);
      setError("");
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isMatched = Boolean(userEmail) && confirmInput.trim() === userEmail;
  const canDelete = isMatched && isOnline && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canDelete) return;

    setSubmitting(true);
    setError("");
    try {
      await onConfirm(deletePhotos);
    } catch (err) {
      setError(
        err?.message || "Gagal menghapus seluruh data. Silakan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-data-modal-title"
        tabIndex={-1}
        className="w-full max-w-lg rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h2
                id="reset-data-modal-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Hapus Seluruh Data Permanen
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Konfirmasi penghapusan seluruh data akun
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-4 text-sm text-rose-900 dark:text-rose-200 space-y-2">
            <p className="font-medium">
              Tindakan ini tidak dapat dibatalkan. Seluruh transaksi, kategori,
              limit pos, dan antrean offline akan dihapus permanen.
            </p>
            <ul className="grid grid-cols-3 gap-2 pt-1 text-center">
              <li className="rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-white/80 dark:bg-[#141D1A] px-2 py-2">
                <span className="block font-mono text-base font-bold tabular-nums text-rose-700 dark:text-rose-300">
                  {counts?.expense ?? 0}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Pengeluaran
                </span>
              </li>
              <li className="rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-white/80 dark:bg-[#141D1A] px-2 py-2">
                <span className="block font-mono text-base font-bold tabular-nums text-rose-700 dark:text-rose-300">
                  {counts?.income ?? 0}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Pemasukan
                </span>
              </li>
              <li className="rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-white/80 dark:bg-[#141D1A] px-2 py-2">
                <span className="block font-mono text-base font-bold tabular-nums text-rose-700 dark:text-rose-300">
                  {counts?.mastercategory ?? 0}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Master Kategori
                </span>
              </li>
            </ul>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={deletePhotos}
              onChange={(e) => setDeletePhotos(e.target.checked)}
              disabled={submitting}
              className="mt-0.5 h-4 w-4 shrink-0 accent-rose-600"
            />
            <span>
              Hapus juga foto struk
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Kosongkan jika ingin mengimpor lagi data dari Excel supaya foto tetap tersambung.
              </span>
            </span>
          </label>

          {!isOnline && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
              Anda sedang offline. Penghapusan seluruh data membutuhkan koneksi
              internet aktif.
            </div>
          )}

          <div>
            <label
              htmlFor="reset-confirm-email"
              className="block text-sm text-slate-700 dark:text-slate-300 mb-2"
            >
              Untuk mengonfirmasi, ketik{" "}
              <code className="select-all rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {userEmail}
              </code>{" "}
              di bawah ini:
            </label>
            <input
              id="reset-confirm-email"
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={userEmail}
              autoComplete="off"
              spellCheck={false}
              disabled={submitting}
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 disabled:opacity-60"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canDelete}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Spinner size={16} />
                  Menghapus...
                </>
              ) : (
                <>
                  <Trash2 size={16} />
                  Hapus Seluruh Data
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
