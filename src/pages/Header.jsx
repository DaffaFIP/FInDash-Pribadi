import { useMemo, useState } from "react";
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
      <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-5 transition-colors">
        {/* Top Row: Title + Month Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6E1] dark:border-[#263530] pb-3.5">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Ringkasan Keuangan
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Arus kas dan sisa pos anggaran bulanan
            </p>
          </div>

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

        {/* 4 Balanced KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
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
                className={`mt-2 font-mono text-xl font-bold tracking-tight tabular-nums ${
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
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Selisih masuk & keluar
            </p>
          </div>

          {/* 2. Pemasukan (Teal) */}
          <div className="rounded-xl border border-teal-200/70 dark:border-teal-900/50 bg-teal-50/50 dark:bg-teal-950/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-100 dark:bg-teal-900/60">
                <ArrowDownLeft size={14} />
              </span>
              <span>Pemasukan</span>
            </div>
            {loading ? (
              <div className="mt-2.5 h-7 w-28 animate-pulse rounded-md bg-teal-100 dark:bg-teal-900/40" />
            ) : (
              <p className="mt-2 font-mono text-xl font-bold tracking-tight text-teal-700 dark:text-teal-300 tabular-nums">
                +Rp {currency(totalIncome)}
              </p>
            )}
            <p className="mt-1 text-[11px] text-teal-700/70 dark:text-teal-400/70 capitalize">
              Periode {monthLabel}
            </p>
          </div>

          {/* 3. Pengeluaran (Rose) */}
          <div className="rounded-xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 dark:bg-rose-900/60">
                <ArrowUpRight size={14} />
              </span>
              <span>Pengeluaran</span>
            </div>
            {loading ? (
              <div className="mt-2.5 h-7 w-28 animate-pulse rounded-md bg-rose-100 dark:bg-rose-900/40" />
            ) : (
              <p className="mt-2 font-mono text-xl font-bold tracking-tight text-rose-700 dark:text-rose-300 tabular-nums">
                -Rp {currency(totalExpense)}
              </p>
            )}
            <p className="mt-1 text-[11px] text-rose-700/70 dark:text-rose-400/70 capitalize">
              Periode {monthLabel}
            </p>
          </div>

          {/* 4. Sisa Total Limit */}
          <div className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E8F3EC] text-green-800 dark:bg-green-950/60 dark:text-green-300">
                <Gauge size={14} />
              </span>
              <span>Sisa Total Limit</span>
            </div>
            {loading ? (
              <div className="mt-2.5 h-7 w-28 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
            ) : hasAnyLimit ? (
              <p
                className={`mt-2 font-mono text-xl font-bold tracking-tight tabular-nums ${
                  totalRemainingLimit < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {totalRemainingLimit < 0
                  ? `-Rp ${currency(Math.abs(totalRemainingLimit))}`
                  : `Rp ${currency(totalRemainingLimit)}`}
              </p>
            ) : (
              <p className="mt-2 text-base font-semibold text-slate-400 dark:text-slate-500">
                Belum diatur
              </p>
            )}
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {hasAnyLimit
                ? `${limitedCount} kategori berbatas`
                : "Atur limit di Admin"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
