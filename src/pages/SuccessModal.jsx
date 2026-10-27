import { useEffect } from "react";

export default function SuccessModal({ isOpen, onClose, message = "Data updated successfully" }) {
  useEffect(() => {
    if (!isOpen) return;
    const id = setTimeout(onClose, 3000);
    return () => clearTimeout(id);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      <style>{`@keyframes toast-drop { 0% { transform: translateY(-120%); opacity: 0; } 60% { transform: translateY(8px); opacity: 1; } 100% { transform: translateY(0); opacity: 1; } } .animate-toast-drop { animation: toast-drop 0.35s ease-out; }`}</style>
      <div className="fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-[60]">
        <div className="animate-toast-drop w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-white dark:bg-slate-800 shadow-xl ring-1 ring-slate-900/5 dark:ring-white/10 overflow-hidden">
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{message}</h2>
            </div>
            <button onClick={onClose} className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}