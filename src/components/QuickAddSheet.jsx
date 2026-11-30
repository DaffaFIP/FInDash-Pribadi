import { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import useModalA11y from "../hooks/useModalA11y";
import Spinner from "./Spinner";
import CategoryBudgetHint from "./CategoryBudgetHint";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

export default function QuickAddSheet({ isOpen, onClose, onSaved }) {
  const { modalRef } = useModalA11y(isOpen, onClose);
  const { mastercategory, addExpense, addIncome } = useFirestore();

  const getTodayString = () => toLocalDateInputValue(todayWIB());

  const [type, setType] = useState("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(getTodayString);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const amountInputRef = useRef(null);

  const handleClose = () => {
    if (submitting) return;
    setErrorMsg("");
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

      if (onSaved) onSaved(payload);
      handleClose();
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
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200"
      >
        {/* Grab handle for touch ergonomics */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#E4E6E1] dark:border-[#263530]">
          <div className="flex items-center gap-2">
            <h2
              id="quick-add-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Catat Transaksi
            </h2>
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
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-[#0C1210] p-1">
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
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Pemasukan
            </button>
          </div>

          {/* Amount Display & Input (Tabular Numbers) */}
          <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210]/70 p-4 text-center focus-within:border-green-700 focus-within:ring-2 focus-within:ring-green-600/20 transition">
            <label
              htmlFor="quick-add-amount"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Nominal
            </label>
            <div className="mt-2 flex justify-center">
              <div
                className="inline-flex max-w-full items-center justify-center gap-1.5 cursor-text"
                onClick={() => amountInputRef.current?.focus()}
              >
                <span className="text-xl font-bold text-slate-400 dark:text-slate-500">
                  Rp
                </span>
                <div className="relative inline-grid max-w-[240px] sm:max-w-[320px] items-center">
                  <span
                    aria-hidden="true"
                    className="col-start-1 row-start-1 invisible whitespace-pre px-0.5 font-mono text-3xl font-bold tracking-tight tabular-nums"
                  >
                    {formatDisplayAmount(amount) || "0"}
                  </span>
                  <input
                    id="quick-add-amount"
                    ref={amountInputRef}
                    type="text"
                    inputMode="numeric"
                    value={formatDisplayAmount(amount)}
                    onChange={handleAmountChange}
                    placeholder="0"
                    className="col-start-1 row-start-1 w-full min-w-[1ch] bg-transparent px-0.5 text-center font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 placeholder-slate-300 dark:placeholder-slate-700 outline-none tabular-nums"
                    required
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Title Input */}
          <div>
            <label
              htmlFor="quick-add-title-input"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Judul
            </label>
            <input
              id="quick-add-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="cth: Makan Siang, Gaji"
              className="h-12 w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 transition"
              required
            />
          </div>

          {/* Category Dropdown (for expense) */}
          {type === "expense" && (
            <div>
              <label
                htmlFor="quick-add-category"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kategori
              </label>
              <select
                id="quick-add-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 transition"
                required
              >
                <option value="">Pilih kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <CategoryBudgetHint
                categoryName={category}
                amount={amount}
                dateValue={date}
              />
            </div>
          )}

          {/* Date Input */}
          <div>
            <label
              htmlFor="quick-add-date"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tanggal
            </label>
            <input
              id="quick-add-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 transition"
              required
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 pb-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-700 text-sm font-semibold text-white shadow-xs hover:bg-green-800 active:scale-[0.98] transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? <Spinner size={18} /> : null}
              <span>{submitting ? "Menyimpan..." : "Simpan"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
