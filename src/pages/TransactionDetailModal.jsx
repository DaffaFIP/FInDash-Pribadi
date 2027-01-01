import { X } from "lucide-react";
import ReceiptPhoto from "../components/ReceiptPhoto";
import useModalA11y from "../hooks/useModalA11y";
import { cleanItems } from "../utils/items";
import { parseLocalDate } from "../utils/time";

const currency = (value) => Math.round(Number(value || 0)).toLocaleString("id-ID");

// Hanya lihat: tanpa edit maupun hapus. Pasang saat ada item yang dipilih.
export default function TransactionDetailModal({ item, onClose }) {
  const { modalRef, handleBackdropClick } = useModalA11y(true, onClose);
  const isIncome = item._type === "income";
  const items = cleanItems(item.items);
  const date = parseLocalDate(item.Date);

  const rows = [
    ["Jenis", isIncome ? "Pemasukan" : "Pengeluaran"],
    ["Kategori", item.category],
    [
      "Tanggal",
      date?.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    ],
  ].filter(([, value]) => value);

  return (
    <>
      <style>{`
        @keyframes popup {
          0% { transform: scale(0.92); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        .animate-popup { animation: popup 0.2s ease-out; }

        @keyframes fade-in {
          0% { opacity: 0; }
          100% { opacity: 1; }
        }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
      `}</style>

      <div
        onClick={handleBackdropClick}
        className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/50 p-4"
      >
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
          tabIndex={-1}
          className="animate-popup w-full max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 outline-none shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2
              id="detail-modal-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              Detail Transaksi
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex h-11 w-11 -mr-2 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition active:scale-95"
            >
              <X size={20} />
            </button>
          </div>

          <div className="space-y-5">
            <div>
              <p className="break-words text-base font-semibold text-slate-800 dark:text-slate-100">
                {item.title || "Tanpa Judul"}
              </p>
              <p
                className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                  isIncome
                    ? "text-teal-600 dark:text-teal-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {isIncome ? "+" : "-"}Rp {currency(item.amount)}
              </p>
            </div>

            <dl className="space-y-2 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-slate-800 dark:text-slate-200">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            {item.receiptKey && <ReceiptPhoto receiptKey={item.receiptKey} />}

            {items.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Daftar barang
                </h3>
                <ul className="divide-y divide-[#E4E6E1] dark:divide-[#263530] text-sm">
                  {items.map((entry, index) => (
                    <li key={index} className="flex justify-between gap-4 py-2">
                      <span className="min-w-0 break-words text-slate-800 dark:text-slate-200">
                        {entry.name}
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {entry.qty.toLocaleString("id-ID")} × Rp {currency(entry.price)}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {currency(entry.qty * entry.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
