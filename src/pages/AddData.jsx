import { useRef, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";
import SuccessModal from "./SuccessModal";
import Spinner from "../components/Spinner";
import CategoryBudgetHint from "../components/CategoryBudgetHint";
import ItemsEditor from "../components/ItemsEditor";
import OrderReview from "../components/OrderReview";
import ReceiptScanner from "../components/ReceiptScanner";
import { auth } from "../firebase";
import { cleanItems } from "../utils/items";
import { toDraftOrders } from "../utils/orders";
import { uploadReceipt } from "../utils/receipts";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

export default function AddTransaction() {
  const today = toLocalDateInputValue(todayWIB());

  const [type, setType] = useState("expense");

  const emptyForm = {
    title: "",
    category: "",
    amount: "",
    Date: today,
    items: [],
    note: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [photo, setPhoto] = useState(""); // base64 JPEG foto struk
  const [scanning, setScanning] = useState(false);
  // Daftar pesanan dari screenshot (lebih dari satu): { orders, date }
  const [review, setReview] = useState(null);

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

  const { mastercategory, expense, addExpense, addIncome } = useFirestore();
  const categories = mastercategory.data;
  const catLoading = mastercategory.loading;
  const [showSuccess, setShowSuccess] = useState(false);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isWarning, setIsWarning] = useState(false);
  const [scannerKey, setScannerKey] = useState(0); // ganti = pesan scan hilang

  const changeType = (next) => {
    if (next === type) return;
    const hasExtras = scanning || photo || review || form.items.length > 0 || form.note.trim();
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
    setForm((current) => ({ ...current, category: "" }));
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
    setForm((current) => ({
      ...current,
      title: order.title,
      amount: String(order.amount),
      items: order.items,
      category: order.category || current.category,
      // Screenshot belanja online tanpa tanggal: pakai hari ini.
      Date:
        result.source === "online"
          ? today
          : toLocalDateInputValue(order.date) || current.Date,
    }));
  };

  const reviewing = type === "expense" && review !== null;

  const shownPhoto = reviewing ? review.photo : photo;

  const finish = (message, warning, savedList) => {
    setSuccessMsg(message);
    setIsWarning(warning);
    setScannerKey((key) => key + 1);
    setShowSuccess(true);
    // Simpan daftar tidak menghapus isian form, dan sebaliknya.
    if (savedList) {
      setReview(null);
    } else {
      setForm(emptyForm);
      setPhoto("");
    }
  };

  const saveOrders = async () => {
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
    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg("");
    try {
      // Foto diunggah sekali, dipakai semua pesanan.
      const receiptKey = review.photo
        ? await uploadReceipt(auth.currentUser, review.photo)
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
      const lostPhoto = Boolean(review.photo && !receiptKey);
      const message = `${selected.length} pengeluaran berhasil ditambahkan`;
      finish(
        lostPhoto ? `${message}, tetapi foto struk tidak tersimpan.` : message,
        lostPhoto,
        true
      );
    } catch {
      setErrorMsg("Gagal menyimpan transaksi. Silakan coba lagi.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || scanning) return;
    if (reviewing) {
      await saveOrders();
      return;
    }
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
      let message = "Transaksi berhasil ditambahkan";
      let warning = false;
      if (type === "expense") {
        data.category = form.category;
        data.items = cleanItems(form.items);
        data.note = form.note.trim();
        data.receiptKey = photo ? await uploadReceipt(auth.currentUser, photo) : "";
        if (photo && !data.receiptKey) {
          message = "Transaksi tersimpan, tetapi foto struk tidak tersimpan.";
          warning = true;
        }
        await addExpense(data);
      } else {
        await addIncome(data);
      }
      finish(message, warning);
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
              onClick={() => changeType("expense")}
              disabled={submitting}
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
              onClick={() => changeType("income")}
              disabled={submitting}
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

        {errorMsg && !reviewing && (
          <div className="mb-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-700 dark:text-rose-400">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <fieldset disabled={submitting} className="min-w-0 space-y-4">
            {/* Scan struk */}
            {type === "expense" && (
              <ReceiptScanner
                key={scannerKey}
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
                onDateChange={(date) =>
                  setReview((current) => ({
                    date,
                    orders: date
                      ? current.orders.map((order) => ({ ...order, date }))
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

              {type === "expense" && (
                <>
                  <ItemsEditor
                    items={form.items}
                    onChange={(items) => setForm((current) => ({ ...current, items }))}
                    amount={form.amount}
                  />

                  <div>
                    <label
                      htmlFor="add-tx-note"
                      className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Catatan
                    </label>
                    <textarea
                      id="add-tx-note"
                      name="note"
                      rows={3}
                      maxLength={500}
                      value={form.note}
                      onChange={handleChange}
                      placeholder="cth: Belanja bulanan"
                      className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting || scanning}
                className="w-full rounded-xl bg-green-700 py-3.5 text-base font-semibold text-white hover:bg-green-800 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:py-3 sm:text-sm flex items-center justify-center gap-2"
              >
                {submitting && <Spinner size={16} />}
                {submitting ? "Menyimpan..." : "Simpan"}
              </button>
              </>
            )}
          </fieldset>
        </form>
      </div>

      <SuccessModal
        isOpen={showSuccess}
        onClose={() => setShowSuccess(false)}
        message={successMsg}
        warning={isWarning}
      />
    </div>
  );
}
