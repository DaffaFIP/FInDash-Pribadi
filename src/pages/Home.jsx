import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import Header from "./Header";
import ExpenseList from "./ExpenseList";
import IncomeList from "./IncomeList";
import { useFirestore } from "../context/FirestoreContext";
import { ArrowDownLeft, ArrowUpRight, ArrowRight, ChevronDown } from "lucide-react";

export default function Home({ user }) {
  const { expense, income, mastercategory } = useFirestore();
  const loading = expense.loading || income.loading;
  const categories = mastercategory?.data || [];

  const [activeFilter, setActiveFilter] = useState("all"); // 'all' | 'expense' | 'income' | categoryName
  const [desktopTab, setDesktopTab] = useState("all"); // 'all' | 'expense' | 'income'

  // Merge and sort recent transactions chronologically
  const recentTransactions = useMemo(() => {
    const exps = (expense.data || []).map((e) => ({ ...e, _type: "expense" }));
    const incs = (income.data || []).map((i) => ({ ...i, _type: "income" }));
    const all = [...exps, ...incs];

    all.sort((a, b) => {
      const da = a.Date ? new Date(a.Date).getTime() : 0;
      const db = b.Date ? new Date(b.Date).getTime() : 0;
      return db - da;
    });

    return all;
  }, [expense.data, income.data]);

  const filteredTransactions = useMemo(() => {
    if (activeFilter === "expense") {
      return recentTransactions.filter((t) => t._type === "expense");
    }
    if (activeFilter === "income") {
      return recentTransactions.filter((t) => t._type === "income");
    }
    if (activeFilter !== "all") {
      return recentTransactions.filter((t) => t.category === activeFilter);
    }
    return recentTransactions;
  }, [recentTransactions, activeFilter]);

  const currency = (val) => Number(val).toLocaleString("id-ID");

  const formatDate = (val) => {
    if (!val) return "-";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-3 sm:p-6 transition-colors">
      <div className="mx-auto max-w-6xl space-y-5">

        {/* Ledger Summary Card (Single Source of Balance Truth) */}
        <Header />

        {/* MOBILE VIEW (< md) */}
        <div className="md:hidden space-y-4">
          {/* Category & Type Filter Dropdown (Full Width) */}
          <div className="relative w-full">
            <select
              id="home-category-filter"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              aria-label="Pilih Kategori Transaksi"
              className="h-11 w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 pr-10 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-xs transition"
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
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400">
              <ChevronDown size={17} />
            </div>
          </div>

          {/* Transactions Ledger Container */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Riwayat Transaksi Terkini
              </h3>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {filteredTransactions.length} catatan
              </span>
            </div>

            {loading ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 p-4 space-y-3">
                <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Belum ada transaksi pada kategori ini
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Sentuh tombol (+) di navigasi bawah untuk mencatat.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTransactions.slice(0, 15).map((item) => {
                  const isIncome = item._type === "income";
                  return (
                    <div
                      key={`${item._type}-${item.id}`}
                      className={`flex items-center justify-between px-4 py-3.5 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40 ${
                        item._pending ? "opacity-60" : ""
                      }`}
                    >
                      {/* Left: Icon & Description */}
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isIncome
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                              : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                          }`}
                        >
                          {isIncome ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {item.title || "Tanpa Judul"}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{formatDate(item.Date)}</span>
                            {item.category && (
                              <>
                                <span>•</span>
                                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-[110px]">
                                  {item.category}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount */}
                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono text-sm sm:text-base font-bold tabular-nums ${
                            isIncome
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {isIncome ? `+${currency(item.amount)}` : `-${currency(item.amount)}`}
                        </p>
                        {item._pending && (
                          <span className="text-[10px] text-amber-500 font-medium">pending</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Advanced Filter / Full Table Accordion */}
          <div className="pt-1">
            <details className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400 list-none">
                <span>Kelola & Cari Detail Transaksi (Tabel Lengkap)</span>
                <span className="transition-transform group-open:rotate-180">▼</span>
              </summary>
              <div className="mt-4 space-y-6 pt-2 border-t border-slate-100 dark:border-slate-800">
                <ExpenseList user={user} />
                <IncomeList user={user} />
              </div>
            </details>
          </div>
        </div>

        {/* DESKTOP VIEW (>= md): Full Ledger Workspace */}
        <div className="hidden md:block space-y-6">
          {/* Desktop Filter Switcher & Quick Action */}
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <label htmlFor="desktop-filter-select" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Filter Transaksi:
              </label>
              <div className="relative min-w-[240px]">
                <select
                  id="desktop-filter-select"
                  value={desktopTab}
                  onChange={(e) => setDesktopTab(e.target.value)}
                  className="h-10 w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 pr-9 text-sm font-semibold text-slate-800 dark:text-slate-200 outline-none focus:border-indigo-500 transition"
                >
                  <option value="all">Semua Transaksi</option>
                  <option value="expense">Pengeluaran Saja</option>
                  <option value="income">Pemasukan Saja</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                  <ChevronDown size={16} />
                </div>
              </div>
            </div>

            <Link
              to="/analytics"
              className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <span>Buka Grafik & Analisis</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Desktop Content by Tab */}
          {desktopTab === "all" && (
            <div className="space-y-6">
              <ExpenseList user={user} />
              <IncomeList user={user} />
            </div>
          )}
          {desktopTab === "expense" && <ExpenseList user={user} />}
          {desktopTab === "income" && <IncomeList user={user} />}
        </div>

      </div>
    </div>
  );
}
