import { useRef, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";
import SuccessModal from "./SuccessModal";
import Spinner from "../components/Spinner";
import CategoryBudgetHint from "../components/CategoryBudgetHint";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

export default function AddTransaction() {
  const today = toLocalDateInputValue(todayWIB());

  const [type, setType] = useState("expense");

  const [form, setForm] = useState({
    title: "",
    category: "",
    amount: "",
    Date: today,
  });

  const formatAmount = (value) => {
    const digits = value.replace(/\D/g, "");
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "amount") {
      const raw = value.replace(/\D/g, "");
      setForm({ ...form, amount: raw });
    } else {
      setForm({ ...form, [name]: value });
    }
  };

  const { mastercategory, addExpense, addIncome } = useFirestore();
  const categories = mastercategory.data;
  const catLoading = mastercategory.loading;
  const [showSuccess, setShowSuccess] = useState(false);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!form.amount || Number(form.amount) <= 0) {
      setErrorMsg("Mohon masukkan nominal yang valid.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const data = {
        title: form.title.trim(),
        amount: Number(form.amount),
        Date: form.Date,
      };
      if (type === "expense") {
        data.category = form.category;
        await addExpense(data);
      } else {
        await addIncome(data);
      }
      setShowSuccess(true);
      setForm({ title: "", category: "", amount: "", Date: today });
    } catch {
      setErrorMsg("Gagal menyimpan transaksi. Silakan coba lagi.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-5 sm:p-6">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Tambah Transaksi
          </h1>

          <div className="flex w-full sm:w-fit rounded-xl bg-slate-100 dark:bg-[#0C1210] p-1">
            <button
              type="button"
              onClick={() => {
                setType("expense");
                setForm({ ...form, category: "" });
              }}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                type === "expense"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              Pengeluaran
            </button>

            <button
              type="button"
              onClick={() => {
                setType("income");
                setForm({ ...form, category: "" });
              }}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                type === "income"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              Pemasukan
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-700 dark:text-rose-400">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Nominal */}
          <div>
            <label
              htmlFor="add-tx-amount"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nominal
            </label>
            <div className="flex items-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3 focus-within:border-green-700 focus-within:ring-2 focus-within:ring-green-600/30 transition">
              <span className="mr-2 text-sm font-semibold text-slate-400 dark:text-slate-500">
                Rp
              </span>
              <input
                id="add-tx-amount"
                type="text"
                inputMode="numeric"
                name="amount"
                value={formatAmount(form.amount)}
                onChange={handleChange}
                placeholder="0"
                className="w-full bg-transparent py-3 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none tabular-nums"
                required
              />
            </div>
          </div>

          {/* Judul */}
          <div>
            <label
              htmlFor="add-tx-title"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Judul
            </label>
            <input
              id="add-tx-title"
              type="text"
              name="title"
              value={form.title}
              onChange={handleChange}
              placeholder="cth: Makan Siang, Gaji"
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
              required
            />
          </div>

          {/* Kategori */}
          {type === "expense" && (
            <div>
              <label
                htmlFor="add-tx-category"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Kategori
              </label>

              <select
                id="add-tx-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
                required
              >
                <option value="">Pilih kategori</option>
                {catLoading ? (
                  <option value="" disabled>
                    Memuat...
                  </option>
                ) : (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))
                )}
              </select>

              <CategoryBudgetHint
                categoryName={form.category}
                amount={form.amount}
                dateValue={form.Date}
              />
            </div>
          )}

          {/* Tanggal */}
          <div>
            <label
              htmlFor="add-tx-date"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Tanggal
            </label>
            <input
              id="add-tx-date"
              type="date"
              name="Date"
              value={form.Date}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-green-700 py-3.5 text-base font-semibold text-white hover:bg-green-800 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:py-3 sm:text-sm flex items-center justify-center gap-2"
          >
            {submitting && <Spinner size={16} />}
            {submitting ? "Menyimpan..." : "Simpan"}
          </button>
        </form>
      </div>

      <SuccessModal
        isOpen={showSuccess}
        onClose={() => setShowSuccess(false)}
        message="Transaksi berhasil ditambahkan"
      />
    </div>
  );
}
