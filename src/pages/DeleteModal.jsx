import { useState, useEffect, useRef, useCallback } from "react";
import Spinner from "../components/Spinner";
import useModalA11y from "../hooks/useModalA11y";

export default function DeleteModal({
    isOpen,
    setIsDeleteOpen,
    confirmDelete,
  }) {
    const [submitting, setSubmitting] = useState(false);
    const [isClosing, setIsClosing] = useState(false);
    const prevOpen = useRef(isOpen);
    const onClose = useCallback(() => setIsDeleteOpen(false), [setIsDeleteOpen]);
    const { modalRef, handleBackdropClick } = useModalA11y(isOpen, onClose);

    useEffect(() => {
      if (prevOpen.current && !isOpen) {
        setIsClosing(true);
        const timer = setTimeout(() => setIsClosing(false), 300);
        return () => clearTimeout(timer);
      }
      prevOpen.current = isOpen;
    }, [isOpen]);

    if (!isOpen && !isClosing) return null;

    const handleConfirm = async () => {
      if (submitting) return;
      setSubmitting(true);
      try {
        await confirmDelete();
      } finally {
        setSubmitting(false);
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

        <div onClick={handleBackdropClick} className={`fixed inset-0 z-50 flex ${isClosing ? "" : "animate-fade-in"} items-center justify-center bg-black/50 p-4`}>

        <div ref={modalRef} role="dialog" aria-modal="true" tabIndex={-1} className={`${isClosing ? "animate-popup-close" : "animate-popup"} w-full max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 shadow-xl outline-none`}>

          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Konfirmasi Hapus
          </h2>
  
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Apakah Anda yakin ingin menghapus data ini?
          </p>
  
          <div className="mt-6 flex justify-end gap-3">
  
            <button
              type="button"
              onClick={() =>
                setIsDeleteOpen(false)
              }
              disabled={submitting}
              className="rounded-lg bg-slate-200 dark:bg-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-rose-600"
            >
              {submitting && <Spinner size={16} />}
              {submitting ? "Menghapus..." : "Hapus"}
            </button>
  
          </div>
        </div>
      </div>
    </>
    );
  }