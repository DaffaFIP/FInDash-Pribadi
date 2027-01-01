import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useFirestore } from "../context/FirestoreContext";
import { calculateCategoryLimits } from "../utils/budget";
import { parseLocalDate, todayWIB } from "../utils/time";
import {
  ChevronLeft,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Gauge,
} from "lucide-react";

export default function Header({ selectedDate, onChangeDate }) {
  const { expense, income, mastercategory } = useFirestore();
  const loading = expense.loading || income.loading;
  const error = expense.error || income.error;

  const [internalDate, setInternalDate] = useState(() => todayWIB());
  const currentDate = selectedDate || internalDate;

  const updateDate = (nextDate) => {
    if (typeof onChangeDate === "function") {
      onChangeDate(nextDate);
    } else {
      setInternalDate(nextDate);
    }
  };

  const activeYear = currentDate.getFullYear();
  const activeMonth = currentDate.getMonth();

  const isCurrentMonth = useMemo(() => {
    const today = todayWIB();
    return today.getFullYear() === activeYear && today.getMonth() === activeMonth;
  }, [activeYear, activeMonth]);

  const monthLabel = useMemo(() => {
    return currentDate.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }, [currentDate]);

  const handlePrevMonth = () => {
    updateDate(new Date(activeYear, activeMonth - 1, 1));
  };

  const handleNextMonth = () => {
    updateDate(new Date(activeYear, activeMonth + 1, 1));
  };

  const handleResetCurrent = () => {
    updateDate(todayWIB());
  };

  // Filter expenses and incomes by active month & year
  const { totalExpense, totalIncome, netBalance } = useMemo(() => {
    const expenses = expense.data || [];
    const incomes = income.data || [];
    let expSum = 0;
    let incSum = 0;

    for (const item of expenses) {
      const d = parseLocalDate(item.Date);
      if (d && d.getFullYear() === activeYear && d.getMonth() === activeMonth) {
        expSum += Number(item.amount) || 0;
      }
    }

    for (const item of incomes) {
      const d = parseLocalDate(item.Date);
      if (d && d.getFullYear() === activeYear && d.getMonth() === activeMonth) {
        incSum += Number(item.amount) || 0;
      }
    }

    return {
      totalExpense: expSum,
      totalIncome: incSum,
      netBalance: incSum - expSum,
    };
  }, [expense.data, income.data, activeYear, activeMonth]);

  // Total remaining limit across categories with limit > 0
  const { hasAnyLimit, limitedCount, totalRemainingLimit } = useMemo(() => {
    const limits = calculateCategoryLimits(
      mastercategory?.data || [],
      expense.data || [],
      activeYear,
      activeMonth
    );
    const limited = limits.filter((c) => c.limit > 0);
    return {
      hasAnyLimit: limited.length > 0,
      limitedCount: limited.length,
      totalRemainingLimit: limited.reduce((sum, c) => sum + c.remaining, 0),
    };
  }, [mastercategory?.data, expense.data, activeYear, activeMonth]);

  const currency = (val) => Math.round(Number(val || 0)).toLocaleString("id-ID");

  return (
    <div className="w-full space-y-3">
      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-center text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Main Ledger Summary Card */}
      <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 md:p-5 transition-colors">
        {/* Top Row: Title + Month Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6E1] dark:border-[#263530] pb-3.5">
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Ringkasan Bulanan
          </h1>

          <div className="flex items-center gap-2">
            {!isCurrentMonth && (
              <button
                type="button"
                onClick={handleResetCurrent}
                className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210] px-3 py-1.5 text-xs font-semibold text-green-700 dark:text-green-400 hover:border-green-700 transition"
              >
                Bulan Ini
              </button>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210] p-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Bulan sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1B2622] active:scale-95 transition"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="min-w-[125px] px-2 text-center text-xs sm:text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Bulan berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1B2622] active:scale-95 transition"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* KPI cards: below md, Saldo Bersih is the block figure and the rest are rows */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 md:gap-3 pt-4">
          {/* 1. Saldo Bersih */}
          <div className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E8F3EC] text-green-800 dark:bg-green-950/60 dark:text-green-300">
                <Wallet size={14} />
              </span>
              <span>Saldo Bersih</span>
            </div>
            {loading ? (
              <div className="mt-2.5 h-7 w-32 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
            ) : (
              <p
                className={`mt-2 font-mono text-2xl md:text-xl font-bold tracking-tight tabular-nums ${
                  netBalance > 0
                    ? "text-green-700 dark:text-green-400"
                    : netBalance < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {netBalance < 0
                  ? `-Rp ${currency(Math.abs(netBalance))}`
                  : `Rp ${currency(netBalance)}`}
              </p>
            )}
          </div>

          {/* 2. Pemasukan (Teal) */}
          <div className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-4 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-x-2 max-md:px-3 max-md:py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-400">
                <ArrowDownLeft size={14} />
              </span>
              <span>Pemasukan</span>
            </div>
            {loading ? (
              <div className="h-7 w-28 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800 md:mt-2.5" />
            ) : (
              <p className="ml-auto whitespace-nowrap font-mono text-xl font-bold tracking-tight text-teal-700 dark:text-teal-300 tabular-nums md:ml-0 md:mt-2">
                +Rp {currency(totalIncome)}
              </p>
            )}
          </div>

          {/* 3. Pengeluaran (Rose) */}
          <div className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-4 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-x-2 max-md:px-3 max-md:py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-400">
                <ArrowUpRight size={14} />
              </span>
              <span>Pengeluaran</span>
            </div>
            {loading ? (
              <div className="h-7 w-28 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800 md:mt-2.5" />
            ) : (
              <p className="ml-auto whitespace-nowrap font-mono text-xl font-bold tracking-tight text-rose-700 dark:text-rose-300 tabular-nums md:ml-0 md:mt-2">
                -Rp {currency(totalExpense)}
              </p>
            )}
          </div>

          {/* 4. Sisa Limit */}
          <div className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-4 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-x-2 max-md:px-3 max-md:py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E8F3EC] text-green-800 dark:bg-green-950/60 dark:text-green-300">
                <Gauge size={14} />
              </span>
              <span>Sisa Limit</span>
            </div>
            <div className="max-md:ml-auto max-md:text-right">
            {loading ? (
              <div className="h-7 w-28 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800 md:mt-2.5" />
            ) : hasAnyLimit ? (
              <>
                <p
                  className={`whitespace-nowrap md:mt-2 font-mono text-xl font-bold tracking-tight tabular-nums ${
                    totalRemainingLimit < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-slate-100"
                  }`}
                >
                  {totalRemainingLimit < 0
                    ? `-Rp ${currency(Math.abs(totalRemainingLimit))}`
                    : `Rp ${currency(totalRemainingLimit)}`}
                </p>
                <p className="md:mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {limitedCount} kategori berbatas
                </p>
              </>
            ) : (
              <>
                <p className="md:mt-2 text-base font-semibold text-slate-400 dark:text-slate-500">
                  Belum ada limit
                </p>
                <Link
                  to="/settings"
                  className="md:mt-1 inline-block text-xs font-semibold text-green-700 dark:text-green-400 hover:underline"
                >
                  Atur Limit →
                </Link>
              </>
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
