import { useState, useRef, useEffect } from "react";
import { X } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import useModalA11y from "../hooks/useModalA11y";
import Spinner from "./Spinner";
import CategoryBudgetHint from "./CategoryBudgetHint";
import ItemsEditor from "./ItemsEditor";
import OrderReview from "./OrderReview";
import ReceiptScanner from "./ReceiptScanner";
import { auth } from "../firebase";
import { cleanItems } from "../utils/items";
import { toDraftOrders } from "../utils/orders";
import { uploadReceipt } from "../utils/receipts";
import { isGuest } from "../utils/guest";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

// Dipasang hanya saat popup terbuka, jadi isiannya kosong lagi setiap dibuka.
export default function QuickAddSheet({ onClose, onSaved }) {
  const { mastercategory, expense, addExpense, addIncome } = useFirestore();
  const categories = mastercategory?.data || [];

  const today = toLocalDateInputValue(todayWIB());

  const [type, setType] = useState("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [items, setItems] = useState([]);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(""); // base64 JPEG foto struk
  const [scanning, setScanning] = useState(false);
  // Daftar pesanan dari screenshot (lebih dari satu): { orders, date, photo }
  const [review, setReview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState("");

  const amountInputRef = useRef(null);

  const reviewing = type === "expense" && review !== null;
  const shownPhoto = reviewing ? review.photo : photo;
  const hasExtras = Boolean(scanning || photo || review || items.length > 0 || note.trim());

  const handleClose = () => {
    if (submittingRef.current) return;
    if (hasExtras && !window.confirm("Buang hasil scan, barang, catatan, dan foto yang belum disimpan?")) {
      return;
    }
    onClose();
  };

  const { modalRef } = useModalA11y(true, handleClose);

  // Auto-focus amount when sheet opens
  useEffect(() => {
    const timer = setTimeout(() => amountInputRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, []);

  const formatDisplayAmount = (digits) => {
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleAmountChange = (e) => {
    const raw = e.target.value.replace(/\D/g, "");
    setAmount(raw);
  };

  const changeType = (next) => {
    if (next === type) return;
    if (
      next === "income" &&
      hasExtras &&
      !window.confirm(
        "Hasil scan, daftar barang, catatan, dan foto struk tidak akan disimpan sebagai pemasukan. Pindah ke Pemasukan?"
      )
    ) {
      return;
    }
    setType(next);
    setCategory("");
    setErrorMsg("");
  };

  const handleScanned = (result, image) => {
    setErrorMsg("");
    const [order] = result.orders;
    // Satu pesanan yang batal / belum bayar tetap lewat daftar (tidak dicentang).
    if (result.orders.length > 1 || order.skip) {
      setReview({
        orders: toDraftOrders(result.orders, today, expense.data),
        date: today,
        photo: image,
      });
      return;
    }
    setPhoto(image);
    setTitle(order.title);
    setAmount(String(order.amount));
    setItems(order.items);
    if (order.category) setCategory(order.category);
    // Screenshot belanja online tanpa tanggal: pakai hari ini.
    if (result.source === "online") setDate(today);
    else setDate((current) => toLocalDateInputValue(order.date) || current);
  };

  const finish = (message, warning) => {
    onSaved(message, warning);
    onClose();
  };

  const save = async (work) => {
    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg("");
    try {
      await work();
    } catch {
      setErrorMsg("Gagal menyimpan transaksi. Silakan coba lagi.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const saveOrders = () => {
    const selected = review.orders.filter((order) => order.checked);
    if (selected.length === 0) return;
    const invalid = selected.find(
      (order) =>
        !order.title.trim() ||
        !(Number(order.amount) > 0) ||
        !order.date ||
        !categories.some((cat) => cat.name === order.category)
    );
    if (invalid) {
      setErrorMsg(
        `Pesanan ${review.orders.indexOf(invalid) + 1}: judul, nominal, kategori, dan tanggal wajib diisi.`
      );
      return;
    }
    return save(async () => {
      // Foto diunggah sekali, dipakai semua pesanan.
      // Foto milik tamu memang tidak disimpan, jadi tanpa peringatan.
      const keptPhoto = isGuest(auth.currentUser) ? null : review.photo;
      const receiptKey = keptPhoto
        ? await uploadReceipt(auth.currentUser, keptPhoto)
        : "";
      for (const order of selected) {
        await addExpense({
          title: order.title.trim(),
          amount: Number(order.amount),
          category: order.category,
          Date: order.date,
          items: cleanItems(order.items),
          note: "",
          receiptKey,
        });
      }
      const lostPhoto = Boolean(keptPhoto && !receiptKey);
      const message = `${selected.length} pengeluaran berhasil ditambahkan`;
      finish(lostPhoto ? `${message}, tetapi foto struk tidak tersimpan.` : message, lostPhoto);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || scanning) return;
    if (reviewing) return saveOrders();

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

    return save(async () => {
      const payload = { title: title.trim(), amount: Number(amount), Date: date };
      let lostPhoto = false;
      if (type === "expense") {
        payload.category = category;
        payload.items = cleanItems(items);
        payload.note = note.trim();
        const keptPhoto = isGuest(auth.currentUser) ? null : photo;
        payload.receiptKey = keptPhoto ? await uploadReceipt(auth.currentUser, keptPhoto) : "";
        lostPhoto = Boolean(keptPhoto && !payload.receiptKey);
        await addExpense(payload);
      } else {
        await addIncome(payload);
      }
      finish(
        lostPhoto
          ? "Transaksi tersimpan, tetapi foto struk tidak tersimpan."
          : "Transaksi berhasil disimpan",
        lostPhoto
      );
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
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
          {errorMsg && !reviewing && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
              {errorMsg}
            </div>
          )}

          {/* Segmented Type Switcher */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-[#0C1210] p-1">
            <button
              type="button"
              onClick={() => changeType("expense")}
              disabled={submitting}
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
              onClick={() => changeType("income")}
              disabled={submitting}
              className={`h-11 rounded-lg text-sm font-semibold transition active:scale-95 ${
                type === "income"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              Pemasukan
            </button>
          </div>

          {type === "expense" && (
            <ReceiptScanner
              categories={categories.map((cat) => cat.name)}
              onScanned={handleScanned}
              onBusyChange={setScanning}
              disabled={submitting || review !== null}
            />
          )}

          {type === "expense" && shownPhoto && (
            <div className="flex items-center gap-3">
              <img
                src={`data:image/jpeg;base64,${shownPhoto}`}
                alt="Pratinjau foto struk"
                className="h-20 w-16 rounded-lg border border-[#E4E6E1] dark:border-[#263530] object-cover"
              />
              <button
                type="button"
                onClick={() =>
                  reviewing
                    ? setReview((current) => ({ ...current, photo: "" }))
                    : setPhoto("")
                }
                disabled={submitting}
                className="text-sm font-semibold text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-60"
              >
                Hapus foto
              </button>
            </div>
          )}

          {reviewing ? (
            <OrderReview
              orders={review.orders}
              categories={categories}
              date={review.date}
              onDateChange={(next) =>
                setReview((current) => ({
                  ...current,
                  date: next,
                  orders: next
                    ? current.orders.map((order) => ({ ...order, date: next }))
                    : current.orders,
                }))
              }
              onChange={(orders) => setReview((current) => ({ ...current, orders }))}
              onCancel={() => {
                setReview(null);
                setErrorMsg("");
              }}
              error={errorMsg}
              submitting={submitting}
              busy={scanning}
            />
          ) : (
            <>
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

              {type === "expense" && (
                <>
                  <ItemsEditor items={items} onChange={setItems} amount={amount} />
                  <div>
                    <label
                      htmlFor="quick-add-note"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Catatan
                    </label>
                    <textarea
                      id="quick-add-note"
                      rows={2}
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="cth: Belanja bulanan"
                      className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 transition"
                    />
                  </div>
            </>
          )}

          {/* Action Buttons */}
          <div className="pt-2 pb-2">
            <button
              type="submit"
              disabled={submitting || scanning}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-700 text-sm font-semibold text-white shadow-xs hover:bg-green-800 active:scale-[0.98] transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? <Spinner size={18} /> : null}
              <span>{submitting ? "Menyimpan..." : "Simpan"}</span>
            </button>
          </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
