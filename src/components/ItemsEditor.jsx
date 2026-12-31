import { Plus, Trash2 } from "lucide-react";
import { cleanItems, itemsTotal } from "../utils/items";

const INPUT =
  "min-w-0 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition";

const formatPrice = (value) =>
  String(value ?? "").replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export default function ItemsEditor({ items, onChange, amount }) {
  const update = (index, patch) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const cleaned = cleanItems(items);
  const total = itemsTotal(cleaned);
  const mismatch = cleaned.some((item) => item.price > 0) && total !== Number(amount);

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
        Daftar barang
      </span>

      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="flex flex-wrap gap-2 sm:flex-nowrap">
            <input
              type="text"
              value={item.name}
              onChange={(e) => update(index, { name: e.target.value })}
              placeholder="Nama barang"
              aria-label={`Nama barang ${index + 1}`}
              className={`${INPUT} basis-full sm:basis-auto sm:flex-1`}
            />
            <input
              type="text"
              inputMode="decimal"
              value={item.qty}
              onChange={(e) => update(index, { qty: e.target.value })}
              placeholder="Jml"
              aria-label={`Jumlah barang ${index + 1}`}
              className={`${INPUT} w-16 font-mono tabular-nums`}
            />
            <input
              type="text"
              inputMode="numeric"
              value={formatPrice(item.price)}
              onChange={(e) => update(index, { price: e.target.value.replace(/\D/g, "") })}
              placeholder="Harga satuan"
              aria-label={`Harga satuan barang ${index + 1}`}
              className={`${INPUT} flex-1 font-mono tabular-nums sm:w-32 sm:flex-none`}
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              aria-label={`Hapus barang ${index + 1}`}
              className="shrink-0 rounded-lg p-2.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>

      {items.length < 100 && (
        <button
          type="button"
          onClick={() => onChange([...items, { name: "", qty: 1, price: "" }])}
          className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
        >
          <Plus size={16} />
          Tambah barang
        </button>
      )}

      {mismatch && (
        <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
          Total barang Rp {total.toLocaleString("id-ID")} berbeda dengan nominal.
        </p>
      )}
    </div>
  );
}
