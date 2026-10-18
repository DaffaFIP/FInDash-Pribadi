import { useState, useRef, useEffect } from "react";
import { X, Check, ChevronDown } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import useModalA11y from "../hooks/useModalA11y";
import Spinner from "./Spinner";
import { todayWIB } from "../utils/time";

export default function QuickAddSheet({ isOpen, onClose, onSaved }) {
  const { modalRef } = useModalA11y(isOpen, onClose);
  const { mastercategory, addExpense, addIncome } = useFirestore();

  const getTodayString = () => {
    const d = todayWIB();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  };

  const [type, setType] = useState("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getTodayString);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  const amountInputRef = useRef(null);

  const handleClose = () => {
    if (submitting) return;
    setErrorMsg("");
    setShowSuccessToast(false);
    setTitle("");
    setAmount("");
    setCategory("");
    setDate(getTodayString());
    onClose();
  };

  // Auto-focus amount when sheet opens
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        amountInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const formatDisplayAmount = (digits) => {
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value.replace(/\D/g, "");
    setAmount(raw);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!amount || Number(amount) <= 0) {
      setErrorMsg("Mohon masukkan nominal yang valid");
      return;
    }

    if (!title.trim()) {
      setErrorMsg("Mohon isi judul transaksi");
      return;
    }

    if (type === "expense" && !category) {
      setErrorMsg("Pilih kategori pengeluaran");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    try {
      const payload = {
        title: title.trim(),
        amount: Number(amount),
        Date: date,
      };

      if (type === "expense") {
        payload.category = category;
        await addExpense(payload);
      } else {
        await addIncome(payload);
      }

      setShowSuccessToast(true);
      if (onSaved) onSaved(payload);

      // Short delay for user to register confirmation before dismissing
      setTimeout(() => {
        setShowSuccessToast(false);
        onClose();
      }, 600);
    } catch {
      setErrorMsg("Gagal menyimpan transaksi. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const categories = mastercategory?.data || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) handleClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200"
      >
        {/* Grab handle for touch ergonomics */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <h2 id="quick-add-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Catat Transaksi
            </h2>
            {showSuccessToast && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-400">
                <Check size={12} /> Tersimpan
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Tutup"
            className="flex h-11 w-11 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition active:scale-95"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
              {errorMsg}
            </div>
          )}

          {/* Segmented Type Switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => {
                setType("expense");
              }}
              className={`h-11 rounded-lg text-sm font-semibold transition active:scale-95 ${
                type === "expense"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => {
                setType("income");
              }}
              className={`h-11 rounded-lg text-sm font-semibold transition active:scale-95 ${
                type === "income"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Pemasukan
            </button>
          </div>

          {/* Amount Display & Input (Tabular Numbers) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-center focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition">
            <label htmlFor="quick-add-amount" className="block text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Nominal ({type === "expense" ? "Keluar" : "Masuk"})
            </label>
            <div className="mt-2 flex items-center justify-center gap-1">
              <span className="text-xl font-bold text-slate-400 dark:text-slate-500">Rp</span>
              <input
                id="quick-add-amount"
                ref={amountInputRef}
                type="text"
                inputMode="numeric"
                value={formatDisplayAmount(amount)}
                onChange={handleAmountChange}
                placeholder="0"
                className="w-full max-w-[280px] bg-transparent text-center font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 placeholder-slate-300 dark:placeholder-slate-700 outline-none tabular-nums"
                required
              />
            </div>
          </div>

          {/* Title Input */}
          <div>
            <label htmlFor="quick-add-title-input" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Judul / Keterangan
            </label>
            <input
              id="quick-add-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="cth: Makan Siang, Bensin, Gaji"
              className="h-12 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
              required
            />
          </div>

          {/* Category Dropdown (for expense) */}
          {type === "expense" && (
            <div>
              <label htmlFor="quick-add-category" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pilih Kategori
              </label>
              <div className="relative">
                <select
                  id="quick-add-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-12 w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 pr-10 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  required
                >
                  <option value="">-- Pilih Kategori --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400">
                  <ChevronDown size={18} />
                </div>
              </div>
            </div>
          )}

          {/* Date Input */}
          <div>
            <label htmlFor="quick-add-date" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal
            </label>
            <input
              id="quick-add-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
              required
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 pb-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.98] transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? <Spinner size={18} /> : null}
              <span>{submitting ? "Menyimpan..." : "Simpan Transaksi"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
