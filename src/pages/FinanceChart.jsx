import { useMemo, useState, useEffect } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";

import { useFirestore } from "../context/FirestoreContext";
import { formatCurrencyCompact } from "../utils/budget";
import { todayWIB } from "../utils/time";

export default function FinanceChart() {
  const { expense, income } = useFirestore();
  const [filter, setFilter] = useState("30days");
  const [showExpense, setShowExpense] = useState(true);
  const [showIncome, setShowIncome] = useState(false);
  const expenses = expense.data;
  const incomes = income.data;
  const loading = expense.loading || income.loading;
  const error = expense.error || income.error;

  // FILTER
  const filteredExpenses = useMemo(() => {
    const toDayStart = (date) => {
      const day = new Date(date);
      day.setHours(0, 0, 0, 0);
      return day;
    };

    const today = toDayStart(todayWIB());

    const isWithinDayRange = (item, daysBack) => {
      if (!item.Date) return false;
      const itemDay = toDayStart(item.Date);
      const rangeStart = new Date(today);
      rangeStart.setDate(today.getDate() - daysBack);
      return itemDay >= rangeStart && itemDay <= today;
    };

    if (filter === "thisMonth") {
      return expenses.filter((item) => {
        if (!item.Date) return false;
        return (
          item.Date.getMonth() === today.getMonth() &&
          item.Date.getFullYear() === today.getFullYear()
        );
      });
    }

    if (filter === "7days") {
      return expenses.filter((item) => isWithinDayRange(item, 7));
    }

    if (filter === "30days") {
      return expenses.filter((item) => isWithinDayRange(item, 30));
    }

    return expenses;
  }, [expenses, filter]);

  const filteredIncomes = useMemo(() => {
    const toDayStart = (date) => {
      const day = new Date(date);
      day.setHours(0, 0, 0, 0);
      return day;
    };

    const today = toDayStart(todayWIB());

    const isWithinDayRange = (item, daysBack) => {
      if (!item.Date) return false;
      const itemDay = toDayStart(item.Date);
      const rangeStart = new Date(today);
      rangeStart.setDate(today.getDate() - daysBack);
      return itemDay >= rangeStart && itemDay <= today;
    };

    if (filter === "thisMonth") {
      return incomes.filter((item) => {
        if (!item.Date) return false;
        return (
          item.Date.getMonth() === today.getMonth() &&
          item.Date.getFullYear() === today.getFullYear()
        );
      });
    }

    if (filter === "7days") {
      return incomes.filter((item) => isWithinDayRange(item, 7));
    }

    if (filter === "30days") {
      return incomes.filter((item) => isWithinDayRange(item, 30));
    }

    return incomes;
  }, [incomes, filter]);

  // CHART DATA
  const chartData = useMemo(() => {
    const toDayStart = (date) => {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return d;
    };

    const getWeekEndingSunday = (date) => {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      const day = d.getDay();
      if (day !== 0) d.setDate(d.getDate() + (7 - day));
      return d;
    };

    if (filter === "thisMonth") {
      const today = toDayStart(todayWIB());
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

      const weeklyData = {};

      const addAmount = (items, keyName) => {
        items.forEach((item) => {
          if (!item.Date) return;
          const itemDate = toDayStart(item.Date);
          if (itemDate < monthStart || itemDate > today) return;

          const sunday = getWeekEndingSunday(itemDate);
          const key = sunday.getTime();

          if (!weeklyData[key]) {
            weeklyData[key] = {
              date: sunday.toLocaleDateString("en-GB"),
              fullDate: new Date(sunday),
              expense: 0,
              income: 0,
            };
          }
          weeklyData[key][keyName] += Number(item.amount);
        });
      };

      addAmount(filteredExpenses, "expense");
      addAmount(filteredIncomes, "income");

      const currentSunday = getWeekEndingSunday(today);
      const currentKey = currentSunday.getTime();
      if (!weeklyData[currentKey]) {
        weeklyData[currentKey] = {
          date: currentSunday.toLocaleDateString("en-GB"),
          fullDate: new Date(currentSunday),
          expense: 0,
          income: 0,
        };
      }

      return Object.values(weeklyData)
        .sort((a, b) => a.fullDate - b.fullDate)
        .map((d) => ({
          ...d,
          expense: d.expense === 0 ? null : d.expense,
          income: d.income === 0 ? null : d.income,
        }));
    }

    if (filter === "30days") {
      const today = toDayStart(todayWIB());
      const rangeStart = new Date(today);
      rangeStart.setDate(today.getDate() - 30);

      // Monday of the week containing rangeStart
      const weekStart = new Date(rangeStart);
      const d = weekStart.getDay();
      weekStart.setDate(weekStart.getDate() - (d === 0 ? 6 : d - 1));
      weekStart.setHours(0, 0, 0, 0);

      const weeklyData = {};

      const addAmount = (items, keyName) => {
        items.forEach((item) => {
          if (!item.Date) return;
          const itemDate = toDayStart(item.Date);
          if (itemDate < weekStart || itemDate > today) return;

          const sunday = getWeekEndingSunday(itemDate);
          const key = sunday.getTime();

          if (!weeklyData[key]) {
            weeklyData[key] = {
              date: sunday.toLocaleDateString("en-GB"),
              fullDate: new Date(sunday),
              expense: 0,
              income: 0,
            };
          }
          weeklyData[key][keyName] += Number(item.amount);
        });
      };

      addAmount(expenses, "expense");
      addAmount(incomes, "income");

      // Ensure current week is included
      const currentSunday = getWeekEndingSunday(today);
      const currentKey = currentSunday.getTime();
      if (!weeklyData[currentKey]) {
        weeklyData[currentKey] = {
          date: currentSunday.toLocaleDateString("en-GB"),
          fullDate: new Date(currentSunday),
          expense: 0,
          income: 0,
        };
      }

      return Object.values(weeklyData)
        .sort((a, b) => a.fullDate - b.fullDate)
        .map((d) => ({
          ...d,
          expense: d.expense === 0 ? null : d.expense,
          income: d.income === 0 ? null : d.income,
        }));
    }

    if (filter === "all") {
      const monthlyData = {};

      const addAmount = (items, keyName) => {
        items.forEach((item) => {
          if (!item.Date) return;
          const d = new Date(item.Date);
          const key = `${d.getFullYear()}-${d.getMonth()}`;
          const monthLabel = `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
          const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);

          if (!monthlyData[key]) {
            monthlyData[key] = {
              date: monthLabel,
              fullDate: monthStart,
              expense: 0,
              income: 0,
            };
          }
          monthlyData[key][keyName] += Number(item.amount);
        });
      };

      addAmount(filteredExpenses, "expense");
      addAmount(filteredIncomes, "income");

      return Object.values(monthlyData)
        .sort((a, b) => a.fullDate - b.fullDate)
        .map((d) => ({
          ...d,
          expense: d.expense === 0 ? null : d.expense,
          income: d.income === 0 ? null : d.income,
        }));
    }

    // daily grouping for 7days
    const groupedData = {};

    const addAmount = (items, keyName) => {
      items.forEach((item) => {
        const dateLabel = item.Date?.toLocaleDateString("en-GB");
        const dateKey = new Date(item.Date);
        dateKey.setHours(0, 0, 0, 0);
        const key = dateKey.getTime();

        if (!groupedData[key]) {
          groupedData[key] = {
            date: dateLabel,
            fullDate: dateKey,
            expense: 0,
            income: 0,
          };
        }

        groupedData[key][keyName] += Number(item.amount);
      });
    };

    addAmount(filteredExpenses, "expense");
    addAmount(filteredIncomes, "income");

    return Object.values(groupedData)
      .sort((a, b) => a.fullDate - b.fullDate)
      .map((d) => ({
        ...d,
        expense: d.expense === 0 ? null : d.expense,
        income: d.income === 0 ? null : d.income,
      }));
  }, [filteredExpenses, filteredIncomes, filter, expenses, incomes]);

  const totalFilteredExpense = useMemo(() => {
    return filteredExpenses.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );
  }, [filteredExpenses]);

  const totalFilteredIncome = useMemo(() => {
    return filteredIncomes.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0
    );
  }, [filteredIncomes]);

  const avgExpense = useMemo(() => {
    const values = chartData.filter((d) => d.expense != null).map((d) => d.expense);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  }, [chartData]);

  const avgIncome = useMemo(() => {
    const values = chartData.filter((d) => d.income != null).map((d) => d.income);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  }, [chartData]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMounted(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const currency = (value) => {
    return Math.round(Number(value || 0)).toLocaleString("id-ID");
  };

  return (
    <div className="w-full space-y-6">
      {error && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-4 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 sm:p-6">
        <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Grafik Arus Kas
        </h2>

        {loading ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
              <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
              <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
            </div>
            <div className="h-[260px] sm:h-[350px] animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
          </div>
        ) : (
        <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-row w-full sm:w-fit rounded-lg bg-slate-100 dark:bg-[#1B2622] p-1">
            {[
              { value: "thisMonth", label: "Bulan Ini" },
              { value: "7days", label: "7 Hari" },
              { value: "30days", label: "30 Hari" },
              { value: "all", label: "Semua" },
            ].map((opt) => (
              <button
                type="button"
                key={opt.value}
                onClick={() => setFilter(opt.value)}
                className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                  filter === opt.value
                    ? "bg-green-700 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-6 border-l border-[#E4E6E1] dark:border-[#263530] pl-4">
            <button
              type="button"
              onClick={() => setShowExpense((prev) => !prev)}
              className={`text-left transition ${showExpense ? "opacity-100" : "opacity-40"}`}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pengeluaran
              </p>
              <p className="font-mono text-lg font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                Rp {currency(totalFilteredExpense)}
              </p>
              <p className="font-mono text-xs tabular-nums text-rose-500/80 dark:text-rose-400/80">
                Rata-rata: Rp {currency(avgExpense)}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setShowIncome((prev) => !prev)}
              className={`text-left transition ${showIncome ? "opacity-100" : "opacity-40"}`}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Pemasukan
              </p>
              <p className="font-mono text-lg font-semibold tabular-nums text-teal-600 dark:text-teal-400">
                Rp {currency(totalFilteredIncome)}
              </p>
              <p className="font-mono text-xs tabular-nums text-teal-600/80 dark:text-teal-400/80">
                Rata-rata: Rp {currency(avgIncome)}
              </p>
            </button>
          </div>
        </div>

        <div className="w-full h-[260px] sm:h-[350px] min-h-[260px] min-w-0">
          {mounted && (
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={260}
            initialDimension={{ width: 300, height: 260 }}
          >
            <LineChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />

              <XAxis dataKey="date" tick={{ fontSize: 12 }} />

              <YAxis
                tickFormatter={formatCurrencyCompact}
                tick={{ fontSize: 12 }}
                width={56}
              />

              <Tooltip
                formatter={(value, name) => [`Rp ${currency(value)}`, name]}
                contentStyle={{
                  backgroundColor: "var(--tooltip-bg)",
                  borderColor: "var(--tooltip-border)",
                  color: "var(--tooltip-color)",
                  borderRadius: "0.75rem",
                }}
              />

              <Legend onClick={(e) => {
                if (e.dataKey === "expense") setShowExpense((prev) => !prev);
                if (e.dataKey === "income") setShowIncome((prev) => !prev);
              }} />

              {showExpense && (
                <ReferenceLine
                  y={avgExpense}
                  stroke="#E11D48"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                />
              )}
              {showIncome && (
                <ReferenceLine
                  y={avgIncome}
                  stroke="#0D9488"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                />
              )}

              <Line
                type="monotone"
                dataKey="expense"
                stroke="#E11D48"
                strokeWidth={3}
                name="Pengeluaran"
                connectNulls
                hide={!showExpense}
              />

              <Line
                type="monotone"
                dataKey="income"
                stroke="#0D9488"
                strokeWidth={3}
                name="Pemasukan"
                connectNulls
                hide={!showIncome}
              />
            </LineChart>
          </ResponsiveContainer>
          )}
        </div>
        </>
        )}
      </div>

    </div>
  );
}
