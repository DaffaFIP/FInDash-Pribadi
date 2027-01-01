import { useState, useMemo } from "react";
import Header from "./Header";
import ExpenseList from "./ExpenseList";
import IncomeList from "./IncomeList";
import TransactionDetailModal from "./TransactionDetailModal";
import CategoryBudgetBoard from "../components/CategoryBudgetBoard";
import { useFirestore } from "../context/FirestoreContext";
import { parseLocalDate, todayWIB } from "../utils/time";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

export default function Home({ user }) {
  const {
    expense,
    income,
    mastercategory,
  } = useFirestore();
  const loading = expense.loading || income.loading;
  const categories = mastercategory?.data || [];

  const [currentDate, setCurrentDate] = useState(() => todayWIB());
  const activeYear = currentDate.getFullYear();
  const activeMonth = currentDate.getMonth();

  const [activeFilter, setActiveFilter] = useState("all"); // 'all' | 'expense' | 'income' | categoryName
  const [desktopTab, setDesktopTab] = useState("all"); // 'all' | 'expense' | 'income'
  const [periodMode, setPeriodMode] = useState("selectedMonth"); // 'selectedMonth' | 'all'
  const [boardCategory, setBoardCategory] = useState("");
  const [detailItem, setDetailItem] = useState(null); // transaksi di popup detail

  const handleSelectBoardCategory = (catName) => {
    setBoardCategory((prev) => (prev === catName ? "" : catName));
    setDesktopTab((prev) => (prev === "income" ? "all" : prev));
  };

  // Merge and sort recent transactions chronologically (for mobile feed)
  const recentTransactions = useMemo(() => {
    const exps = (expense.data || []).map((e) => ({ ...e, _type: "expense" }));
    const incs = (income.data || []).map((i) => ({ ...i, _type: "income" }));
    const all = [...exps, ...incs];

    all.sort((a, b) => {
      const da = parseLocalDate(a.Date)?.getTime() || 0;
      const db = parseLocalDate(b.Date)?.getTime() || 0;
      return db - da;
    });

    return all;
  }, [expense.data, income.data]);

  const filteredTransactions = useMemo(() => {
    return recentTransactions.filter((t) => {
      if (periodMode === "selectedMonth") {
        const d = parseLocalDate(t.Date);
        if (!d || d.getFullYear() !== activeYear || d.getMonth() !== activeMonth) {
          return false;
        }
      }

      if (boardCategory) {
        return t._type === "expense" && t.category === boardCategory;
      }

      if (activeFilter === "expense") return t._type === "expense";
      if (activeFilter === "income") return t._type === "income";
      if (activeFilter !== "all") return t.category === activeFilter;
      return true;
    });
  }, [
    recentTransactions,
    periodMode,
    activeYear,
    activeMonth,
    boardCategory,
    activeFilter,
  ]);

  const currency = (val) => Math.round(Number(val || 0)).toLocaleString("id-ID");

  const formatDate = (val) => {
    const d = parseLocalDate(val);
    if (!d) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const periodYear = periodMode === "selectedMonth" ? activeYear : null;
  const periodMonth = periodMode === "selectedMonth" ? activeMonth : null;

  return (
    <div className="px-3 py-4 sm:px-6 sm:py-6 transition-colors">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Ledger Summary Card */}
        <Header selectedDate={currentDate} onChangeDate={setCurrentDate} />

        {/* Monthly Category Limit Board */}
        <CategoryBudgetBoard
          year={activeYear}
          month={activeMonth}
          activeCategory={boardCategory}
          onSelectCategory={handleSelectBoardCategory}
          hideWhenEmpty
        />

        {/* MOBILE VIEW (< md) */}
        <div className="md:hidden space-y-4">
          {/* Period & Category Controls */}
          <div className="flex items-center gap-2">
            <select
              id="home-category-filter"
              value={boardCategory || activeFilter}
              onChange={(e) => {
                if (boardCategory) setBoardCategory("");
                setActiveFilter(e.target.value);
              }}
              aria-label="Pilih Kategori Transaksi"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 transition"
            >
              <option value="all">Semua Transaksi</option>
              <option value="expense">Semua Pengeluaran</option>
              <option value="income">Semua Pemasukan</option>
              {categories.length > 0 && (
                <optgroup label="Kategori Pengeluaran">
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <div className="flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-1">
              <button
                type="button"
                onClick={() => setPeriodMode("selectedMonth")}
                className={`flex h-full items-center rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                  periodMode === "selectedMonth"
                    ? "bg-[#E8F3EC] text-green-800 dark:bg-green-950/70 dark:text-green-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Bulan Ini
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode("all")}
                className={`flex h-full items-center rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                  periodMode === "all"
                    ? "bg-[#E8F3EC] text-green-800 dark:bg-green-950/70 dark:text-green-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Semua
              </button>
            </div>
          </div>

          {/* Transactions Ledger Container */}
          <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E4E6E1] dark:border-[#263530] px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Riwayat Transaksi Terkini
              </h3>
              <span className="font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                {filteredTransactions.length} transaksi
              </span>
            </div>

            {loading ? (
              <div className="p-4 space-y-3">
                <div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Belum ada transaksi pada periode atau kategori ini
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Sentuh tombol (+) di navigasi bawah untuk mencatat.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E4E6E1] dark:divide-[#263530]">
                {filteredTransactions.slice(0, 15).map((item) => {
                  const isIncome = item._type === "income";
                  const rowKey = `${item._type}-${item.id}`;
                  return (
                    <div
                      key={rowKey}
                      className={`transition hover:bg-[#F7F6F2]/70 dark:hover:bg-[#1B2622]/60 ${
                        item._pending ? "opacity-60" : ""
                      }`}
                    >
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => setDetailItem(item)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-600"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              isIncome
                                ? "bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft size={18} />
                            ) : (
                              <ArrowUpRight size={18} />
                            )}
                          </span>
                          <span className="block min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                              {item.title || "Tanpa Judul"}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="whitespace-nowrap">{formatDate(item.Date)}</span>
                              {item.category && (
                                <>
                                  <span>•</span>
                                  <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[110px]">
                                    {item.category}
                                  </span>
                                </>
                              )}
                            </span>
                          </span>
                        </span>

                        <span className="block shrink-0 text-right">
                          <span
                            className={`block font-mono text-sm sm:text-base font-bold tabular-nums ${
                              isIncome
                                ? "text-teal-600 dark:text-teal-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {isIncome
                              ? `+Rp ${currency(item.amount)}`
                              : `-Rp ${currency(item.amount)}`}
                          </span>
                          {item._pending && (
                            <span className="text-xs text-amber-500 font-medium">
                              menunggu sinkronisasi
                            </span>
                          )}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Advanced Filter / Full Table Accordion */}
          <div className="pt-1">
            <details className="group rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4">
              <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-green-700 dark:text-green-400 list-none">
                <span>Cari & Filter Detail Transaksi</span>
                <span className="transition-transform group-open:rotate-180">▼</span>
              </summary>
              <div className="mt-4 space-y-6 pt-3 border-t border-[#E4E6E1] dark:border-[#263530]">
                <ExpenseList
                  user={user}
                  periodYear={periodYear}
                  periodMonth={periodMonth}
                  externalCategory={boardCategory || null}
                  onClearExternalCategory={() => setBoardCategory("")}
                />
                <IncomeList
                  user={user}
                  periodYear={periodYear}
                  periodMonth={periodMonth}
                />
              </div>
            </details>
          </div>
        </div>

        {/* DESKTOP VIEW (>= md): Full Ledger Workspace */}
        <div className="hidden md:block space-y-5">
          {/* Desktop Segmented Pill Control + Period Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6E1] dark:border-[#263530] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Segmented Pill: Semua | Pengeluaran | Pemasukan */}
              <div
                role="tablist"
                aria-label="Filter Jenis Transaksi"
                className="inline-flex items-center gap-1 rounded-full border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-1"
              >
                {[
                  { key: "all", label: "Semua" },
                  { key: "expense", label: "Pengeluaran" },
                  { key: "income", label: "Pemasukan" },
                ].map((tab) => {
                  const active = desktopTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDesktopTab(tab.key)}
                      className={`rounded-full px-4 py-1.5 text-xs lg:text-sm font-semibold transition ${
                        active
                          ? "bg-[#E8F3EC] text-green-800 dark:bg-green-950/70 dark:text-green-300"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Period Toggle: Bulan Ini | Semua */}
              <div className="inline-flex items-center gap-1 rounded-full border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-1">
                <button
                  type="button"
                  onClick={() => setPeriodMode("selectedMonth")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    periodMode === "selectedMonth"
                      ? "bg-[#E8F3EC] text-green-800 dark:bg-green-950/70 dark:text-green-300"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  Bulan Ini
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodMode("all")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    periodMode === "all"
                      ? "bg-[#E8F3EC] text-green-800 dark:bg-green-950/70 dark:text-green-300"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  Semua
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Content by Tab */}
          {desktopTab === "all" && (
            <div className="space-y-6">
              <ExpenseList
                user={user}
                periodYear={periodYear}
                periodMonth={periodMonth}
                externalCategory={boardCategory || null}
                onClearExternalCategory={() => setBoardCategory("")}
              />
              <IncomeList
                user={user}
                periodYear={periodYear}
                periodMonth={periodMonth}
              />
            </div>
          )}
          {desktopTab === "expense" && (
            <ExpenseList
              user={user}
              periodYear={periodYear}
              periodMonth={periodMonth}
              externalCategory={boardCategory || null}
              onClearExternalCategory={() => setBoardCategory("")}
            />
          )}
          {desktopTab === "income" && (
            <IncomeList
              user={user}
              periodYear={periodYear}
              periodMonth={periodMonth}
            />
          )}
        </div>
      </div>

      {detailItem && (
        <TransactionDetailModal item={detailItem} onClose={() => setDetailItem(null)} />
      )}
    </div>
  );
}
