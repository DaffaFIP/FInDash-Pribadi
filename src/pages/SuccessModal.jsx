import { useEffect } from "react";

export default function SuccessModal({
  isOpen,
  onClose,
  message = "Data berhasil diperbarui",
  warning = false, // peringatan: kuning dan tidak menutup sendiri
}) {
  useEffect(() => {
    if (!isOpen || warning) return;
    const id = setTimeout(onClose, 3000);
    return () => clearTimeout(id);
  }, [isOpen, onClose, warning]);

  if (!isOpen) return null;

  return (
    <>
      <style>{`@keyframes toast-drop { 0% { transform: translateY(-120%); opacity: 0; } 60% { transform: translateY(8px); opacity: 1; } 100% { transform: translateY(0); opacity: 1; } } .animate-toast-drop { animation: toast-drop 0.35s ease-out; }`}</style>
      <div className="fixed top-[max(1rem,env(safe-area-inset-top))] md:top-20 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-[60]">
        <div
          role={warning ? "alert" : undefined}
          className={`animate-toast-drop w-[calc(100vw-2rem)] max-w-sm rounded-2xl border shadow-lg overflow-hidden ${
            warning
              ? "border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950"
              : "border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A]"
          }`}
        >
          <div className="flex items-center gap-3 p-4">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                warning ? "bg-amber-100 dark:bg-amber-900/60" : "bg-[#E8F3EC] dark:bg-green-950/60"
              }`}
            >
              <svg
                className={`h-5 w-5 ${
                  warning ? "text-amber-700 dark:text-amber-400" : "text-green-700 dark:text-green-400"
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d={warning ? "M12 8v5m0 3.5v.5" : "M5 13l4 4L19 7"}
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {message}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1B2622] transition cursor-pointer"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
