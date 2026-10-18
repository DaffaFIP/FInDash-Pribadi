import { useState, useEffect, useRef, useCallback } from "react";
import Spinner from "../components/Spinner";
import useModalA11y from "../hooks/useModalA11y";

export default function EditModal({
    isOpen,
    editData,
    setEditData,
    setIsEditOpen,
    handleUpdate,
    type = "expense",
  }) {
    const [isClosing, setIsClosing] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const prevOpen = useRef(isOpen);
    const onClose = useCallback(() => setIsEditOpen(false), [setIsEditOpen]);
    const { modalRef, handleBackdropClick } = useModalA11y(isOpen, onClose);

    useEffect(() => {
      if (prevOpen.current && !isOpen) {
        setIsClosing(true);
        const timer = setTimeout(() => {
          setIsClosing(false);
        }, 300);
        return () => clearTimeout(timer);
      }
      prevOpen.current = isOpen;
    }, [isOpen]);

    if (!isOpen && !isClosing) return null;

    const handleChange = (e) => {
      setEditData({
        ...editData,
        [e.target.name]:
          e.target.value,
      });
    };

    const handleSave = async () => {
      if (submitting) return;
      setSubmitting(true);
      try {
        await handleUpdate();
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <>
        <style>{`
          @keyframes popup {
            0% { transform: scale(0.7); opacity: 0; }
            100% { transform: scale(1); opacity: 1; }
          }
          .animate-popup { animation: popup 0.3s ease-out; }

          @keyframes popup-close {
            0% { transform: scale(1); opacity: 1; }
            100% { transform: scale(0.7); opacity: 0; }
          }
          .animate-popup-close { animation: popup-close 0.3s ease-in forwards; }

          @keyframes fade-in {
            0% { opacity: 0; }
            100% { opacity: 1; }
          }
          .animate-fade-in { animation: fade-in 0.2s ease-out; }

        `}</style>

        <div onClick={handleBackdropClick} className={`fixed inset-0 z-50 flex ${isClosing ? '' : 'animate-fade-in'} items-center justify-center bg-black/50`}>

        <div ref={modalRef} role="dialog" aria-modal="true" tabIndex={-1} className={`${isClosing ? 'animate-popup-close' : 'animate-popup'} w-full max-w-md rounded-2xl bg-white dark:bg-slate-800 p-6 outline-none`}>

          <h2 className="mb-4 text-2xl font-bold dark:text-slate-100">
            Edit Transaction
          </h2>

          <div className="space-y-4">

            <input
              type="text"
              name="title"
              value={editData.title}
              onChange={handleChange}
              placeholder="Title"
              className="w-full rounded-lg border dark:border-slate-600 p-3 outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500 dark:bg-slate-700 dark:text-slate-200"
            />

            {type === "expense" && (
              <input
                type="text"
                name="category"
                value={editData.category}
                onChange={handleChange}
                placeholder="Category"
                className="w-full rounded-lg border dark:border-slate-600 p-3 outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500 dark:bg-slate-700 dark:text-slate-200"
              />
            )}

            <input
              type="number"
              name="amount"
              value={editData.amount}
              onChange={handleChange}
              placeholder="Amount"
              className="w-full rounded-lg border dark:border-slate-600 p-3 outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500 dark:bg-slate-700 dark:text-slate-200"
            />

            <input
              type="date"
              name="Date"
              value={editData.Date}
              onChange={handleChange}
              className="w-full rounded-lg border dark:border-slate-600 p-3 outline-none focus:border-transparent focus:ring-2 focus:ring-indigo-500 dark:bg-slate-700 dark:text-slate-200"
            />

            <div className="flex justify-end gap-2">

              <button
                onClick={() =>
                  setIsEditOpen(false)
                }
                disabled={submitting}
                className="rounded-lg bg-slate-300 dark:bg-slate-600 dark:text-slate-200 px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleSave}
                disabled={submitting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-2"
              >
                {submitting && <Spinner size={16} />}
                {submitting ? "Saving..." : "Save"}
              </button>

            </div>
          </div>
        </div>
      </div>
    </>
    );
  }
