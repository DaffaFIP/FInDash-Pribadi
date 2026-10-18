import { useMemo, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";
import { todayWIB } from "../utils/time";
import { ChevronLeft, ChevronRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";

export default function Header() {
  const { expense, income } = useFirestore();
  const loading = expense.loading || income.loading;
  const error = expense.error || income.error;

  const [currentDate, setCurrentDate] = useState(() => todayWIB());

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
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleResetCurrent = () => {
    setCurrentDate(todayWIB());
  };

  // Filter expenses and incomes by active month & year
  const { totalExpense, totalIncome, netBalance } = useMemo(() => {
    const expenses = expense.data || [];
    const incomes = income.data || [];
    let expSum = 0;
    let incSum = 0;

    for (const item of expenses) {
      if (!item.Date) continue;
      const d = new Date(item.Date);
      if (d.getFullYear() === activeYear && d.getMonth() === activeMonth) {
        expSum += Number(item.amount) || 0;
      }
    }

    for (const item of incomes) {
      if (!item.Date) continue;
      const d = new Date(item.Date);
      if (d.getFullYear() === activeYear && d.getMonth() === activeMonth) {
        incSum += Number(item.amount) || 0;
      }
    }

    return {
      totalExpense: expSum,
      totalIncome: incSum,
      netBalance: incSum - expSum,
    };
  }, [expense.data, income.data, activeYear, activeMonth]);

  const currency = (val) => Number(val).toLocaleString("id-ID");

  return (
    <div className="w-full space-y-3">
      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-center text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Main Ledger Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs transition-colors">
        {/* Month Selector Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="px-2 text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">
              {monthLabel}
            </span>
            <button
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              onClick={handleResetCurrent}
              className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              Bulan Ini
            </button>
          )}
        </div>

        {/* Hero Figure: Net Balance */}
        <div className="pt-4 pb-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Saldo Bersih (Net Cash Flow)
          </p>
          {loading ? (
            <div className="mt-2 h-9 w-44 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          ) : (
            <div className="mt-1 flex items-baseline gap-2">
              <span className={`font-mono text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${
                netBalance > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : netBalance < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-900 dark:text-slate-100"
              }`}>
                {netBalance < 0 ? `-Rp ${currency(Math.abs(netBalance))}` : `Rp ${currency(netBalance)}`}
              </span>
            </div>
          )}
        </div>

        {/* Dual Metric Split: Income & Expense */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          {/* Income Box */}
          <div className="rounded-xl border border-emerald-100 dark:border-emerald-950/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60">
                <ArrowDownLeft size={13} />
              </span>
              <span>Pemasukan</span>
            </div>
            {loading ? (
              <div className="mt-2 h-6 w-24 animate-pulse rounded bg-emerald-100 dark:bg-emerald-900/40" />
            ) : (
              <p className="mt-1 font-mono text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                +Rp {currency(totalIncome)}
              </p>
            )}
          </div>

          {/* Expense Box */}
          <div className="rounded-xl border border-rose-100 dark:border-rose-950/60 bg-rose-50/50 dark:bg-rose-950/20 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/60">
                <ArrowUpRight size={13} />
              </span>
              <span>Pengeluaran</span>
            </div>
            {loading ? (
              <div className="mt-2 h-6 w-24 animate-pulse rounded bg-rose-100 dark:bg-rose-900/40" />
            ) : (
              <p className="mt-1 font-mono text-base sm:text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                -Rp {currency(totalExpense)}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
