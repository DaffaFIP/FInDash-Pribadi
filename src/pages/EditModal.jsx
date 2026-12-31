import { useState, useEffect, useRef, useCallback } from "react";
import { X } from "lucide-react";
import Spinner from "../components/Spinner";
import CategoryBudgetHint from "../components/CategoryBudgetHint";
import { useFirestore } from "../context/FirestoreContext";
import useModalA11y from "../hooks/useModalA11y";
import ItemsEditor from "../components/ItemsEditor";
import { auth } from "../firebase";
import { fetchReceiptUrl } from "../utils/receipts";

function EditModalForm({
  isClosing,
  editData,
  setEditData,
  setIsEditOpen,
  handleUpdate,
  type,
  modalRef,
  handleBackdropClick,
}) {
  const { mastercategory } = useFirestore();
  const [submitting, setSubmitting] = useState(false);

  // Capture initial values once when the modal opens so edits preview net delta accurately
  const [originalSnapshot] = useState(() => ({
    amount: Number(editData?.amount || 0),
    category: editData?.category || "",
    Date: editData?.Date || null,
  }));

  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  // Blob URL dicabut saat modal dilepas, termasuk yang datang sesudahnya.
  const blobUrl = useRef("");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
      blobUrl.current = "";
    };
  }, []);

  const showReceipt = async () => {
    setReceiptLoading(true);
    setReceiptError("");
    try {
      const url = await fetchReceiptUrl(auth.currentUser, editData.receiptKey);
      if (!alive.current) return URL.revokeObjectURL(url);
      blobUrl.current = url;
      setReceiptUrl(url);
    } catch (err) {
      const timedOut = err.message.startsWith("Koneksi terlalu lama");
      if (alive.current) setReceiptError(timedOut ? err.message : "Foto struk tidak ditemukan.");
    } finally {
      if (alive.current) setReceiptLoading(false);
    }
  };

  const categories = mastercategory?.data || [];
  const currentCategory = String(editData?.category || "");
  const hasLegacyCategory =
    Boolean(currentCategory) &&
    !categories.some((cat) => cat.name === currentCategory);

  const formatAmount = (value) => {
    const digits =
      typeof value === "number"
        ? Number.isFinite(value)
          ? String(Math.round(value))
          : ""
        : String(value ?? "").replace(/\D/g, "");
    if (!digits) return "";
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "amount") {
      const raw = value.replace(/\D/g, "");
      setEditData({
        ...editData,
        amount: raw,
      });
    } else {
      setEditData({
        ...editData,
        [name]: value,
      });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await handleUpdate();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className={`fixed inset-0 z-50 flex ${isClosing ? "" : "animate-fade-in"} items-center justify-center bg-black/50 p-4`}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-modal-title"
        tabIndex={-1}
        className={`${isClosing ? "animate-popup-close" : "animate-popup"} w-full max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 outline-none shadow-2xl max-h-[90vh] overflow-y-auto`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="edit-modal-title"
            className="text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            Edit Transaksi
          </h2>
          <button
            type="button"
            onClick={() => setIsEditOpen(false)}
            disabled={submitting}
            aria-label="Tutup"
            className="flex h-11 w-11 -mr-2 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition active:scale-95 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="edit-tx-amount"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nominal
            </label>
            <div className="flex items-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3 focus-within:border-green-700 focus-within:ring-2 focus-within:ring-green-600/30 transition">
              <span className="mr-2 text-sm font-semibold text-slate-400 dark:text-slate-500">
                Rp
              </span>
              <input
                id="edit-tx-amount"
                type="text"
                inputMode="numeric"
                name="amount"
                value={formatAmount(editData?.amount)}
                onChange={handleChange}
                placeholder="0"
                className="w-full bg-transparent py-3 font-mono text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-tx-title"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Judul
            </label>
            <input
              id="edit-tx-title"
              type="text"
              name="title"
              value={editData.title || ""}
              onChange={handleChange}
              placeholder="cth: Makan Siang, Gaji"
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
              required
            />
          </div>

          {type === "expense" && (
            <div>
              <label
                htmlFor="edit-tx-category"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Kategori
              </label>
              <select
                id="edit-tx-category"
                name="category"
                value={currentCategory}
                onChange={handleChange}
                className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
                required
              >
                <option value="">Pilih kategori</option>
                {hasLegacyCategory && (
                  <option value={currentCategory}>
                    {currentCategory} (Kategori lama)
                  </option>
                )}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <CategoryBudgetHint
                categoryName={currentCategory}
                amount={editData.amount}
                dateValue={editData.Date}
                previousAmount={originalSnapshot.amount}
                previousCategory={originalSnapshot.category}
                previousDate={originalSnapshot.Date}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="edit-tx-date"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tanggal
            </label>
            <input
              id="edit-tx-date"
              type="date"
              name="Date"
              value={editData.Date || ""}
              onChange={handleChange}
              className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
              required
            />
          </div>

          {type === "expense" && (
            <>
              <ItemsEditor
                items={editData.items || []}
                onChange={(items) => setEditData((current) => ({ ...current, items }))}
                amount={editData.amount}
              />

              <div>
                <label
                  htmlFor="edit-tx-note"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Catatan
                </label>
                <textarea
                  id="edit-tx-note"
                  name="note"
                  rows={3}
                  maxLength={500}
                  value={editData.note || ""}
                  onChange={handleChange}
                  placeholder="cth: Belanja bulanan"
                  className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition"
                />
              </div>

              {editData.receiptKey && (
                <div>
                  {receiptUrl ? (
                    <img
                      src={receiptUrl}
                      alt="Foto struk"
                      className="w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530]"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={showReceipt}
                      disabled={receiptLoading}
                      className="flex items-center gap-2 text-sm font-semibold text-green-700 dark:text-green-400 hover:underline disabled:opacity-60"
                    >
                      {receiptLoading && <Spinner size={16} />}
                      Lihat struk
                    </button>
                  )}
                  {receiptError && (
                    <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">
                      {receiptError}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsEditOpen(false)}
              disabled={submitting}
              className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 transition"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-green-700 hover:bg-green-800 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-2 transition"
            >
              {submitting && <Spinner size={16} />}
              {submitting ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditModal({
  isOpen,
  editData,
  setEditData,
  setIsEditOpen,
  handleUpdate,
  type = "expense",
}) {
  const [isClosing, setIsClosing] = useState(false);
  const prevOpen = useRef(isOpen);
  const onClose = useCallback(() => setIsEditOpen(false), [setIsEditOpen]);
  const { modalRef, handleBackdropClick } = useModalA11y(isOpen, onClose);

  useEffect(() => {
    if (prevOpen.current && !isOpen) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setIsClosing(false);
      }, 300);
      prevOpen.current = isOpen;
      return () => clearTimeout(timer);
    }
    prevOpen.current = isOpen;
  }, [isOpen]);

  if (!isOpen && !isClosing) return null;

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

      <EditModalForm
        key={editData?.id || "edit"}
        isClosing={isClosing}
        editData={editData}
        setEditData={setEditData}
        setIsEditOpen={setIsEditOpen}
        handleUpdate={handleUpdate}
        type={type}
        modalRef={modalRef}
        handleBackdropClick={handleBackdropClick}
      />
    </>
  );
}
