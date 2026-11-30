import { useMemo, useState } from "react";
import { SquarePen, Trash2 } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import { calculateCategoryLimits } from "../utils/budget";
import { todayWIB } from "../utils/time";
import DeleteModal from "./DeleteModal";
import EditCategory from "./EditCategory";

const formatRupiah = (value) =>
  `Rp ${Math.round(Number(value || 0)).toLocaleString("id-ID")}`;

function CategoryBadge({ cat }) {
  return (
    <span
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
      style={{ backgroundColor: cat.color || "#15803D" }}
    >
      <i
        className={`fa-solid fa-${cat.icon || "tag"} text-xs`}
        aria-hidden="true"
      />
    </span>
  );
}

export default function MasterCategory({ onSuccess }) {
  const {
    mastercategory,
    expense,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useFirestore();
  const categories = mastercategory.data;
  const catLoading = mastercategory.loading;
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);

  const today = todayWIB();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const limitById = useMemo(() => {
    const items = calculateCategoryLimits(
      categories,
      expense.data,
      currentYear,
      currentMonth
    );
    const map = new Map();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [categories, expense.data, currentYear, currentMonth]);

  const sortedCategories = useMemo(
    () =>
      [...categories].sort((a, b) =>
        String(a.name || "").localeCompare(String(b.name || ""), "id")
      ),
    [categories]
  );

  const categoryRows = useMemo(
    () =>
      sortedCategories.map((cat) => {
        const limitInfo = limitById.get(cat.id);
        const limitValue = Number(cat.limit || 0);
        const hasLimit = Boolean(limitValue > 0 && limitInfo);
        const status = limitInfo?.status || "unlimited";
        const barColor =
          status === "exceeded"
            ? "bg-rose-600 dark:bg-rose-500"
            : status === "warning"
              ? "bg-amber-500 dark:bg-amber-400"
              : "bg-green-700 dark:bg-green-500";
        const remainingTextClass =
          status === "exceeded"
            ? "text-rose-600 dark:text-rose-400"
            : status === "warning"
              ? "text-amber-600 dark:text-amber-400"
              : "text-green-700 dark:text-green-400";

        return {
          cat,
          limitInfo,
          limitValue,
          hasLimit,
          barColor,
          remainingTextClass,
        };
      }),
    [sortedCategories, limitById]
  );

  const handleDeleteCat = (cat) => {
    setDeleteTarget(cat);
  };

  const confirmDeleteCat = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
      onSuccess?.("Kategori berhasil dihapus");
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenAdd = () => {
    setEditTarget({ name: "", color: "#15803D", icon: "", limit: "" });
  };

  const handleEditCat = (cat) => {
    setEditTarget({
      id: cat.id,
      name: cat.name,
      color: cat.color || "#15803D",
      icon: cat.icon || "",
      limit: cat.limit ? String(cat.limit) : "",
    });
  };

  const handleSaveCat = async () => {
    if (!editTarget || !editTarget.name.trim()) return;
    try {
      const data = {
        name: editTarget.name.trim(),
        color: editTarget.color || "#15803D",
        icon: editTarget.icon || "",
        limit: Number(editTarget.limit || 0),
      };
      if (editTarget.id) {
        await updateCategory(editTarget.id, data);
        onSuccess?.("Kategori berhasil diperbarui");
      } else {
        await addCategory(data);
        onSuccess?.("Kategori berhasil ditambahkan");
      }
      setEditTarget(null);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <div className="w-full rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Master Kategori
          </h3>
        </div>

        {catLoading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Memuat kategori...
          </p>
        ) : categoryRows.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Belum ada kategori.
          </p>
        ) : (
          <>
            <div className="sm:hidden space-y-2.5">
              {categoryRows.map(
                ({
                  cat,
                  limitInfo,
                  limitValue,
                  hasLimit,
                  barColor,
                  remainingTextClass,
                }) => (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/50 dark:bg-[#0C1210]/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CategoryBadge cat={cat} />
                        <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {cat.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditCat(cat)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] text-slate-600 dark:text-slate-300 hover:border-green-700 hover:text-green-700 dark:hover:text-green-400 transition-colors"
                          title="Edit"
                          aria-label={`Edit kategori ${cat.name}`}
                        >
                          <SquarePen size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCat(cat)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200/80 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white transition-colors"
                          title="Hapus"
                          aria-label={`Hapus kategori ${cat.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {hasLimit ? (
                      <div className="mt-3 space-y-1.5 border-t border-[#E4E6E1]/70 dark:border-[#263530] pt-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            Limit{" "}
                            <span className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-200">
                              {formatRupiah(limitValue)}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {limitInfo.percent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{
                              width: `${Math.min(100, limitInfo.percent)}%`,
                            }}
                          />
                        </div>
                        <p
                          className={`font-mono text-xs font-semibold tabular-nums ${remainingTextClass}`}
                        >
                          {limitInfo.remaining < 0
                            ? `Melebihi ${formatRupiah(Math.abs(limitInfo.remaining))}`
                            : `Sisa ${formatRupiah(limitInfo.remaining)}`}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-2.5 border-t border-[#E4E6E1]/70 dark:border-[#263530] pt-2">
                        <span className="text-xs text-slate-400 dark:text-slate-400">
                          Tanpa limit
                        </span>
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E4E6E1] dark:border-[#263530]">
                    <th className="py-2.5 pr-2 font-medium text-slate-500 dark:text-slate-400">
                      Kategori
                    </th>
                    <th className="px-2 py-2.5 text-right font-medium text-slate-500 dark:text-slate-400">
                      Limit / Bulan
                    </th>
                    <th className="min-w-[180px] px-2 py-2.5 font-medium text-slate-500 dark:text-slate-400">
                      Sisa Bulan Ini
                    </th>
                    <th className="w-20 py-2.5 pl-2 text-right font-medium text-slate-500 dark:text-slate-400">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {categoryRows.map(
                    ({
                      cat,
                      limitInfo,
                      limitValue,
                      hasLimit,
                      barColor,
                      remainingTextClass,
                    }) => (
                      <tr
                        key={cat.id}
                        className="border-b border-slate-100 dark:border-[#263530] last:border-0"
                      >
                        <td className="py-3 pr-2 font-medium text-slate-800 dark:text-slate-100">
                          <div className="flex items-center gap-2.5">
                            <CategoryBadge cat={cat} />
                            <span>{cat.name}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-right font-mono text-sm tabular-nums text-slate-700 dark:text-slate-200">
                          {limitValue > 0 ? (
                            formatRupiah(limitValue)
                          ) : (
                            <span className="font-sans text-xs text-slate-400 dark:text-slate-400">
                              Tanpa limit
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          {hasLimit ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span
                                  className={`font-mono font-semibold tabular-nums ${remainingTextClass}`}
                                >
                                  {limitInfo.remaining < 0
                                    ? `Melebihi ${formatRupiah(Math.abs(limitInfo.remaining))}`
                                    : `Sisa ${formatRupiah(limitInfo.remaining)}`}
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                  {limitInfo.percent}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                <div
                                  className={`h-full rounded-full transition-all ${barColor}`}
                                  style={{
                                    width: `${Math.min(100, limitInfo.percent)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              —
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-2">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleEditCat(cat)}
                              className="rounded-lg p-1.5 text-slate-500 dark:text-slate-300 hover:bg-green-50 dark:hover:bg-green-950/50 hover:text-green-700 dark:hover:text-green-400 transition-colors"
                              title="Edit"
                              aria-label={`Edit kategori ${cat.name}`}
                            >
                              <SquarePen size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCat(cat)}
                              className="rounded-lg p-1.5 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
                              title="Hapus"
                              aria-label={`Hapus kategori ${cat.name}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={handleOpenAdd}
          className="mt-4 w-full rounded-lg border-2 border-dashed border-slate-300 dark:border-[#263530] py-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:border-green-700 dark:hover:border-green-500 hover:text-green-700 dark:hover:text-green-400 transition"
        >
          + Tambah Kategori
        </button>
      </div>

      <EditCategory
        isOpen={!!editTarget}
        editData={editTarget}
        setEditData={setEditTarget}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveCat}
      />

      <DeleteModal
        isOpen={!!deleteTarget}
        setIsDeleteOpen={() => setDeleteTarget(null)}
        confirmDelete={confirmDeleteCat}
      />
    </>
  );
}
