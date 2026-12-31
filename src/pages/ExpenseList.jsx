import { useMemo, useState } from "react";
import EditModal from "./EditModal";
import DeleteModal from "./DeleteModal";
import SuccessModal from "./SuccessModal";
import { Trash2, SquarePen } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import { parseLocalDate, toLocalDateInputValue } from "../utils/time";
import { cleanItems } from "../utils/items";

export default function ExpenseList({
  user,
  periodYear = null,
  periodMonth = null,
  externalCategory = null,
  onClearExternalCategory,
}) {
  const { expense, updateExpense, deleteExpense } = useFirestore();
  const expenses = useMemo(() => expense.data || [], [expense.data]);
  const loading = expense.loading;
  const error = expense.error;

  const [searchTerm, setSearchTerm] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [sortDirection, setSortDirection] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editData, setEditData] = useState({
    id: "",
    title: "",
    category: "",
    amount: "",
    Date: "",
  });
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const activeCategoryFilter = externalCategory || selectedCategory;
  const hasActiveFilter = Boolean(
    searchTerm || startDate || endDate || activeCategoryFilter !== "all"
  );

  const confirmDelete = async () => {
    try {
      await deleteExpense(deleteId);
      setIsDeleteOpen(false);
      setDeleteId(null);
      setSuccessMessage("Data berhasil dihapus");
      setIsSuccessOpen(true);
    } catch (err) {
      console.log(err);
    }
  };

  const handleUpdate = async () => {
    try {
      await updateExpense(editData.id, {
        title: editData.title,
        category: editData.category,
        amount: Number(editData.amount),
        Date: parseLocalDate(editData.Date) || new Date(),
        items: cleanItems(editData.items),
        note: String(editData.note || "").trim(),
      });
      setIsEditOpen(false);
      setSuccessMessage("Data berhasil diperbarui");
      setIsSuccessOpen(true);
    } catch (err) {
      console.log(err);
    }
  };

  const currency = (value) =>
    Math.round(Number(value || 0)).toLocaleString("id-ID");

  const formatDateID = (val) => {
    const d = parseLocalDate(val);
    if (!d) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const renderDetails = (item) => {
    const count = cleanItems(item.items).length;
    if (!count && !item.note) return null;
    return (
      <div className="mt-0.5 text-xs font-normal text-slate-500 dark:text-slate-400">
        {count > 0 && <p>{count} barang</p>}
        {item.note && <p className="line-clamp-2 break-words">{item.note}</p>}
      </div>
    );
  };

  const categoryOptions = useMemo(() => {
    return [
      "all",
      ...new Set(expenses.map((item) => item.category).filter(Boolean)),
    ];
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const startParsed = parseLocalDate(startDate);
    const endParsed = parseLocalDate(endDate);
    const startTs = startParsed ? startParsed.getTime() : null;
    const endTs = endParsed ? endParsed.getTime() : null;
    const searchLower = searchTerm.trim().toLowerCase();

    return expenses.filter((item) => {
      const textMatch =
        !searchLower ||
        [item.title, item.note, ...cleanItems(item.items).map((row) => row.name)]
          .some((text) => String(text || "").toLowerCase().includes(searchLower));

      const categoryMatch =
        activeCategoryFilter === "all" ||
        item.category === activeCategoryFilter;

      const itemDate = parseLocalDate(item.Date);
      const periodMatch =
        periodYear === null ||
        periodMonth === null ||
        (Boolean(itemDate) &&
          itemDate.getFullYear() === periodYear &&
          itemDate.getMonth() === periodMonth);

      const itemTs = itemDate ? itemDate.getTime() : null;
      const dateMatch =
        (!startTs || (itemTs !== null && itemTs >= startTs)) &&
        (!endTs || (itemTs !== null && itemTs <= endTs));

      return textMatch && categoryMatch && periodMatch && dateMatch;
    });
  }, [
    expenses,
    searchTerm,
    activeCategoryFilter,
    periodYear,
    periodMonth,
    startDate,
    endDate,
  ]);

  const sortedExpenses = useMemo(() => {
    if (!sortDirection) {
      return [...filteredExpenses].sort((a, b) => {
        const ta = parseLocalDate(a.Date)?.getTime() || 0;
        const tb = parseLocalDate(b.Date)?.getTime() || 0;
        return tb - ta;
      });
    }
    return [...filteredExpenses].sort((a, b) => {
      const diff = Number(a.amount) - Number(b.amount);
      return sortDirection === "asc" ? diff : -diff;
    });
  }, [filteredExpenses, sortDirection]);

  const totalPages = Math.ceil(sortedExpenses.length / itemsPerPage);
  const safePage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safePage - 1) * itemsPerPage;
  const currentData = sortedExpenses.slice(startIndex, startIndex + itemsPerPage);

  const pageRange = useMemo(() => {
    const total = totalPages;
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);

    const pages = [1];
    let start = Math.max(2, safePage);
    let end = Math.min(total - 1, safePage);

    if (safePage <= 3) {
      start = 2;
      end = 4;
    }
    if (safePage >= total - 2) {
      start = total - 3;
      end = total - 1;
    }

    if (start > 2) pages.push("...");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push("...");
    if (total > 1) pages.push(total);

    return pages;
  }, [safePage, totalPages]);

  const openEditModal = (item) => {
    setEditData({
      ...item,
      Date: toLocalDateInputValue(item.Date),
      items: item.items || [],
      note: item.note || "",
      receiptKey: item.receiptKey || "",
    });
    setIsEditOpen(true);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setStartDate("");
    setEndDate("");
    setSelectedCategory("all");
    onClearExternalCategory?.();
    setCurrentPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Daftar Pengeluaran
          </h2>
          {!loading && (
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {sortedExpenses.length} transaksi
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className="mb-3 flex w-full items-center justify-between rounded-xl border border-dashed border-[#E4E6E1] dark:border-[#263530] px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:border-green-700 hover:text-green-700 dark:hover:text-green-400 transition sm:hidden"
        >
          <span>Filter</span>
          <span>{showFilters ? "▲" : "▼"}</span>
        </button>

        {loading ? (
          <div className="space-y-3">
            <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-11 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          </div>
        ) : (
          <>
            {/* Filter Toolbar */}
            <div
              className={`mb-4 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-3 ${
                showFilters ? "block" : "hidden"
              } sm:block`}
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari judul, catatan, barang..."
                  className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/20 sm:w-48"
                />

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Tanggal mulai"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/20 sm:flex-none"
                  />
                  <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    s/d
                  </span>
                  <input
                    type="date"
                    aria-label="Tanggal akhir"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/20 sm:flex-none"
                  />
                </div>

                <select
                  aria-label="Filter kategori"
                  value={activeCategoryFilter}
                  onChange={(e) => {
                    onClearExternalCategory?.();
                    setSelectedCategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/20 sm:w-auto sm:min-w-[160px]"
                >
                  <option value="all">Semua Kategori</option>
                  {categoryOptions
                    .filter((c) => c !== "all")
                    .map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                </select>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="w-full rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3.5 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:border-green-700 hover:text-green-700 dark:hover:text-green-400 sm:ml-auto sm:w-auto"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden space-y-2.5">
              {currentData.length > 0 ? (
                currentData.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/40 dark:bg-[#0C1210]/40 p-3.5 ${
                      item._pending ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.title}
                        </p>
                        {renderDetails(item)}
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {formatDateID(item.Date)}
                        </p>
                      </div>
                      <p className="shrink-0 font-mono text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                        -Rp {currency(item.amount)}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between">
                      {item.category ? (
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          {item.category}
                        </span>
                      ) : (
                        <span />
                      )}
                      {user && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            aria-label="Edit"
                            onClick={() => openEditModal(item)}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] text-green-700 dark:text-green-400 transition hover:bg-green-700 hover:text-white active:scale-95"
                          >
                            <SquarePen size={17} />
                          </button>
                          <button
                            type="button"
                            aria-label="Hapus"
                            onClick={() => {
                              setDeleteId(item.id);
                              setIsDeleteOpen(true);
                            }}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 transition hover:bg-rose-600 hover:text-white active:scale-95"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-[#E4E6E1] dark:border-[#263530] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Belum ada data transaksi.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto rounded-xl border border-[#E4E6E1] dark:border-[#263530]">
              <table className="w-full border-collapse">
                <thead className="bg-[#F7F6F2] dark:bg-[#0C1210] border-b border-[#E4E6E1] dark:border-[#263530]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Judul
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Tanggal
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Kategori
                    </th>
                    <th
                      className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none hover:text-green-700 dark:hover:text-green-400"
                      onClick={() => {
                        setSortDirection((prev) =>
                          prev === null ? "asc" : prev === "asc" ? "desc" : null
                        );
                        setCurrentPage(1);
                      }}
                    >
                      <span className="inline-flex items-center justify-end gap-1">
                        Nominal
                        {sortDirection === "asc"
                          ? " ↑"
                          : sortDirection === "desc"
                            ? " ↓"
                            : ""}
                      </span>
                    </th>
                    {user && (
                      <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Aksi
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E4E6E1] dark:divide-[#263530]">
                  {currentData.length > 0 ? (
                    currentData.map((item) => (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#F7F6F2]/70 dark:hover:bg-[#1B2622]/60 transition ${
                          item._pending ? "opacity-60" : ""
                        }`}
                      >
                        <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                          {renderDetails(item)}
                        </td>

                        <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDateID(item.Date)}
                        </td>

                        <td className="px-4 py-3 text-sm">
                          {item.category ? (
                            <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                              {item.category}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                          -Rp {currency(item.amount)}
                        </td>

                        {user && (
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                              <button
                                type="button"
                                aria-label="Edit"
                                onClick={() => openEditModal(item)}
                                className="rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210] p-2 text-slate-700 dark:text-slate-200 transition hover:border-green-700 hover:bg-green-700 hover:text-white"
                              >
                                <SquarePen size={16} />
                              </button>

                              <button
                                type="button"
                                aria-label="Hapus"
                                onClick={() => {
                                  setDeleteId(item.id);
                                  setIsDeleteOpen(true);
                                }}
                                className="rounded-lg border border-rose-200/80 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 p-2 text-rose-600 dark:text-rose-400 transition hover:bg-rose-600 hover:text-white"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={user ? 5 : 4}
                        className="p-8 text-center text-sm text-slate-500 dark:text-slate-400"
                      >
                        Belum ada data transaksi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-1 sm:justify-start">
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.max(safePage - 1, 1))}
                  disabled={safePage === 1}
                  className="rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:py-2 sm:text-sm hover:border-green-700 transition"
                >
                  ‹ Sebelumnya
                </button>

                {pageRange.map((page, i) =>
                  page === "..." ? (
                    <span
                      key={`ellipsis-${i}`}
                      className="px-1.5 text-xs text-slate-400 dark:text-slate-500 sm:px-2 sm:text-sm"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-[32px] rounded-lg border px-2 py-1.5 text-center font-mono text-xs font-semibold sm:min-w-[36px] sm:py-2 sm:text-sm tabular-nums transition ${
                        safePage === page
                          ? "border-green-700 bg-green-700 text-white"
                          : "border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] text-slate-700 dark:text-slate-200 hover:border-green-700"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage(Math.min(safePage + 1, Math.max(totalPages, 1)))
                  }
                  disabled={safePage === totalPages || totalPages === 0}
                  className="rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:py-2 sm:text-sm hover:border-green-700 transition"
                >
                  Berikutnya ›
                </button>
              </div>
            )}

            <EditModal
              type="expense"
              isOpen={isEditOpen}
              editData={editData}
              setEditData={setEditData}
              setIsEditOpen={setIsEditOpen}
              handleUpdate={handleUpdate}
            />

            <DeleteModal
              isOpen={isDeleteOpen}
              setIsDeleteOpen={setIsDeleteOpen}
              confirmDelete={confirmDelete}
            />

            <SuccessModal
              isOpen={isSuccessOpen}
              onClose={() => setIsSuccessOpen(false)}
              message={successMessage}
            />
          </>
        )}
      </div>
    </div>
  );
}
