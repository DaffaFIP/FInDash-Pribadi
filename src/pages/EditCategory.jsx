import { useState } from "react";
import Spinner from "../components/Spinner";
import useModalA11y from "../hooks/useModalA11y";

const ICONS = [
  "utensils", "coffee", "cake", "burger", "carrot", "apple-whole", "egg", "fish",
  "car", "bus", "motorcycle", "bicycle", "gas-pump", "plane", "train", "truck",
  "wifi", "lightbulb", "bolt", "water", "phone", "envelope", "tv", "laptop",
  "film", "gamepad", "music", "headset", "book", "camera", "dice", "guitar",
  "cart-shopping", "bag-shopping", "gift", "tag", "gem", "wallet", "coins", "piggy-bank",
  "heart-pulse", "dumbbell", "person-running", "soap", "house", "paw", "tree", "leaf",
  "users", "globe", "clock", "calendar", "star", "heart", "bell", "gear",
];

export default function EditCategory({ isOpen, editData, setEditData, onClose, onSave }) {
  const [search, setSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { modalRef, handleBackdropClick } = useModalA11y(isOpen, onClose);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSave();
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = ICONS.filter((icon) =>
    icon.toLowerCase().includes(search.toLowerCase())
  );

  const handleChange = (e) => {
    setEditData({
      ...editData,
      [e.target.name]: e.target.value,
    });
  };

  const handleLimitChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "");
    const normalized = digits.replace(/^0+(?=\d)/, "");
    setEditData({
      ...editData,
      limit: normalized,
    });
  };

  const rawLimitDigits = String(editData.limit ?? "").replace(/\D/g, "");
  const formattedLimit = rawLimitDigits
    ? Number(rawLimitDigits).toLocaleString("id-ID")
    : "";

  const isSaveDisabled = submitting || !editData.name?.trim();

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

      <div onClick={handleBackdropClick} className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/50 p-4">
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          className="animate-popup w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 shadow-xl outline-none"
        >
          <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
            {editData.id ? "Edit Kategori" : "Tambah Kategori"}
          </h2>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Nama Kategori
              </label>
              <input
                type="text"
                name="name"
                value={editData.name}
                onChange={handleChange}
                placeholder="cth: Pangan, Transportasi"
                className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] p-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-green-700 focus:ring-2 focus:ring-green-600/30 outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Limit Pengeluaran / Bulan (Opsional)
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 text-sm font-medium text-slate-500 dark:text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  name="limit"
                  inputMode="numeric"
                  value={formattedLimit}
                  onChange={handleLimitChange}
                  placeholder="0"
                  className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] py-2.5 pl-10 pr-3 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-green-700 focus:ring-2 focus:ring-green-600/30 outline-none"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Kosongkan atau isi 0 jika tanpa limit bulanan
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Warna
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  name="color"
                  value={editData.color || "#15803D"}
                  onChange={handleChange}
                  className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-transparent p-0.5"
                />
                <input
                  type="text"
                  name="color"
                  value={editData.color}
                  onChange={handleChange}
                  placeholder="#15803D"
                  className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] p-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:border-green-700 focus:ring-2 focus:ring-green-600/30 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Ikon
              </label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama ikon..."
                className="mb-2 w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] p-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-green-700 focus:ring-2 focus:ring-green-600/30 outline-none"
              />
              <div className="grid max-h-40 grid-cols-8 gap-2 overflow-y-auto rounded-lg border border-[#E4E6E1] dark:border-[#263530] p-2">
                {filtered.map((icon) => (
                  <button
                    key={icon}
                    onClick={() => {
                      setEditData({ ...editData, icon });
                      setSearch("");
                    }}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition ${
                      editData.icon === icon
                        ? "border-green-700 bg-[#E8F3EC] dark:bg-green-950/60 text-green-700 dark:text-green-400"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400"
                    }`}
                    title={icon}
                    type="button"
                  >
                    <i className={`fa-solid fa-${icon}`} />
                  </button>
                ))}
                {search && filtered.length === 0 && (
                  <div className="col-span-8 py-3 text-center text-sm text-slate-400 dark:text-slate-500">
                    Tidak ada ikon yang cocok.
                  </div>
                )}
              </div>
              {editData.icon && (
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: editData.color || "#15803D" }}
                    >
                      <i
                        className={`fa-solid fa-${editData.icon} text-xs`}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Ikon terpilih
                    </span>
                  </div>
                  <button
                    onClick={() => setEditData({ ...editData, icon: "" })}
                    className="text-xs text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 transition"
                    type="button"
                  >
                    Hapus ikon
                  </button>
                </div>
              )}
              {search && !ICONS.includes(search) && (
                <button
                  onClick={() => {
                    setEditData({ ...editData, icon: search });
                    setSearch("");
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 py-2 text-sm text-slate-600 dark:text-slate-300 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition"
                  type="button"
                >
                  <i className="fa-solid fa-wand-magic-sparkles" />
                  <span>Gunakan ikon: {search}</span>
                </button>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg bg-slate-200 dark:bg-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaveDisabled}
                className="flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-green-700"
              >
                {submitting && <Spinner size={16} />}
                {submitting ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
