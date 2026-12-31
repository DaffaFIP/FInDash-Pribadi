import ItemsEditor from "./ItemsEditor";
import Spinner from "./Spinner";

const INPUT =
  "w-full min-w-0 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/30 transition";

const formatAmount = (value) =>
  String(value ?? "").replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export default function OrderReview({
  orders,
  categories,
  date,
  onDateChange,
  onChange,
  onCancel,
  error,
  submitting,
  busy,
}) {
  const count = orders.filter((order) => order.checked).length;
  const update = (id, patch) =>
    onChange(orders.map((order) => (order.id === id ? { ...order, ...patch } : order)));

  return (
    <div
      className="space-y-4"
      // Enter di kolom isian jangan langsung menyimpan semua pesanan.
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
      }}
    >
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {orders.length} pesanan ditemukan
      </h2>

      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Tanggal untuk semua
        <input
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className={`${INPUT} mt-1.5`}
        />
      </label>

      <ul className="space-y-3">
        {orders.map((order, index) => (
          <li
            key={order.id}
            className="space-y-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] p-3"
          >
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={order.checked}
                onChange={(e) => update(order.id, { checked: e.target.checked })}
                aria-label={`Simpan pesanan ${index + 1}`}
                className="h-5 w-5 shrink-0 accent-green-700"
              />
              <input
                type="text"
                value={order.title}
                onChange={(e) => update(order.id, { title: e.target.value })}
                placeholder="Judul"
                aria-label={`Judul pesanan ${index + 1}`}
                className={INPUT}
              />
            </div>

            {order.duplicate && (
              <span className="inline-block rounded-full bg-amber-100 dark:bg-amber-900/60 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                mungkin sudah dicatat
              </span>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={formatAmount(order.amount)}
                onChange={(e) => update(order.id, { amount: e.target.value.replace(/\D/g, "") })}
                placeholder="Nominal (Rp)"
                aria-label={`Nominal pesanan ${index + 1}`}
                className={`${INPUT} font-mono tabular-nums`}
              />
              <input
                type="date"
                value={order.date}
                onChange={(e) => update(order.id, { date: e.target.value })}
                aria-label={`Tanggal pesanan ${index + 1}`}
                className={INPUT}
              />
            </div>

            <select
              value={categories.some((cat) => cat.name === order.category) ? order.category : ""}
              onChange={(e) => update(order.id, { category: e.target.value })}
              aria-label={`Kategori pesanan ${index + 1}`}
              className={INPUT}
            >
              <option value="">Pilih kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <details>
              <summary className="cursor-pointer text-sm font-semibold text-slate-600 dark:text-slate-300">
                Barang ({order.items.length})
              </summary>
              <div className="mt-2">
                <ItemsEditor
                  items={order.items}
                  onChange={(items) => update(order.id, { items })}
                  amount={order.amount}
                />
              </div>
            </details>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1B2622] transition"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={submitting || busy || count === 0}
          className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-sm font-semibold text-white hover:bg-green-800 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting && <Spinner size={16} />}
          {submitting ? "Menyimpan..." : `Simpan ${count} pengeluaran`}
        </button>
      </div>
    </div>
  );
}
