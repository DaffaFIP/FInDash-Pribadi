import { useMemo, useState, useEffect } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

import { useFirestore } from "../context/FirestoreContext";
import { formatCurrencyCompact } from "../utils/budget";
import { todayWIB, formatDayLabel, formatMonthLabel, formatWeekLabel } from "../utils/time";

export default function CategoryChart({ filter: externalFilter }) {
  const { expense, mastercategory } = useFirestore();
  const expenses = expense.data;
  const masterCategories = mastercategory.data;
  const loading = expense.loading || mastercategory.loading;
  const error = expense.error;
  const [internalFilter, setInternalFilter] = useState("30days");
  const filter = externalFilter ?? internalFilter;
  const hasExternalFilter = externalFilter !== undefined;
  const [hiddenCategories, setHiddenCategories] = useState({});

  const categoryColorMap = useMemo(() => {
    const map = {};
    masterCategories.forEach((cat) => {
      map[cat.name] = cat.color;
    });
    map.Lainnya = "#64748B";
    return map;
  }, [masterCategories]);

  const getColor = (category) => categoryColorMap[category] || "#64748B";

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

      filteredExpenses.forEach((item) => {
        if (!item.Date) return;
        const category = item.category || "Lainnya";
        const itemDate = toDayStart(item.Date);
        if (itemDate < monthStart || itemDate > today) return;

        const sunday = getWeekEndingSunday(itemDate);
        const key = sunday.getTime();

        if (!weeklyData[key]) {
          weeklyData[key] = {
            date: formatWeekLabel(sunday, monthStart, today),
            tooltipLabel: formatWeekLabel(sunday, monthStart, today, true),
            fullDate: new Date(sunday),
          };
        }
        weeklyData[key][category] =
          (weeklyData[key][category] || 0) + Number(item.amount);
      });

      const currentSunday = getWeekEndingSunday(today);
      const currentKey = currentSunday.getTime();
      if (!weeklyData[currentKey]) {
        weeklyData[currentKey] = {
          date: formatWeekLabel(currentSunday, monthStart, today),
          tooltipLabel: formatWeekLabel(currentSunday, monthStart, today, true),
          fullDate: new Date(currentSunday),
        };
      }

      return Object.values(weeklyData)
        .sort((a, b) => a.fullDate - b.fullDate);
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

      filteredExpenses.forEach((item) => {
        if (!item.Date) return;
        const category = item.category || "Lainnya";
        const itemDate = toDayStart(item.Date);
        if (itemDate < weekStart || itemDate > today) return;

        const sunday = getWeekEndingSunday(itemDate);
        const key = sunday.getTime();

        if (!weeklyData[key]) {
          weeklyData[key] = {
            date: formatWeekLabel(sunday, weekStart, today),
            tooltipLabel: formatWeekLabel(sunday, weekStart, today, true),
            fullDate: new Date(sunday),
          };
        }
        weeklyData[key][category] =
          (weeklyData[key][category] || 0) + Number(item.amount);
      });

      const currentSunday = getWeekEndingSunday(today);
      const currentKey = currentSunday.getTime();
      if (!weeklyData[currentKey]) {
        weeklyData[currentKey] = {
          date: formatWeekLabel(currentSunday, weekStart, today),
          tooltipLabel: formatWeekLabel(currentSunday, weekStart, today, true),
          fullDate: new Date(currentSunday),
        };
      }

      return Object.values(weeklyData)
        .sort((a, b) => a.fullDate - b.fullDate);
    }

    if (filter === "all") {
      const monthlyData = {};

      filteredExpenses.forEach((item) => {
        if (!item.Date) return;
        const category = item.category || "Lainnya";
        const d = new Date(item.Date);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        const monthLabel = formatMonthLabel(d);
        const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);

        if (!monthlyData[key]) {
          monthlyData[key] = {
            date: monthLabel,
            tooltipLabel: monthLabel,
            fullDate: monthStart,
          };
        }
        monthlyData[key][category] =
          (monthlyData[key][category] || 0) + Number(item.amount);
      });

      return Object.values(monthlyData)
        .sort((a, b) => a.fullDate - b.fullDate);
    }

    const groupedData = {};

    filteredExpenses.forEach((item) => {
      if (!item.Date) return;
      const category = item.category || "Lainnya";
      const dateKey = new Date(item.Date);
      dateKey.setHours(0, 0, 0, 0);
      const key = dateKey.getTime();

      if (!groupedData[key]) {
        groupedData[key] = {
          date: formatDayLabel(dateKey),
          tooltipLabel: formatDayLabel(dateKey, true),
          fullDate: dateKey,
        };
      }
      groupedData[key][category] =
        (groupedData[key][category] || 0) + Number(item.amount);
    });

    return Object.values(groupedData)
      .sort((a, b) => a.fullDate - b.fullDate);
  }, [filteredExpenses, filter]);

  const allCategories = useMemo(() => {
    const cats = new Set();
    chartData.forEach((d) => {
      Object.keys(d).forEach((key) => {
        if (!["date", "tooltipLabel", "fullDate"].includes(key)) cats.add(key);
      });
    });
    return [...cats];
  }, [chartData]);

  const visibleCategories = useMemo(() => {
    const result = {};
    allCategories.forEach((cat) => {
      result[cat] = !hiddenCategories[cat];
    });
    return result;
  }, [allCategories, hiddenCategories]);

  // A trend (and an average) needs at least two buckets with data.
  const pointCount = chartData.filter((d) =>
    allCategories.some((cat) => d[cat] != null)
  ).length;
  const hasTrend = pointCount > 1;

  // Average per period with a trend, otherwise the plain total.
  const categoryValues = useMemo(() => {
    const result = {};
    allCategories.forEach((cat) => {
      const values = chartData
        .filter((d) => d[cat] != null)
        .map((d) => d[cat]);
      const total = values.reduce((a, b) => a + b, 0);
      if (!hasTrend) result[cat] = total;
      else result[cat] = values.length > 1 ? total / values.length : null;
    });
    return result;
  }, [allCategories, chartData, hasTrend]);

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
    <div className="h-full w-full">
      {error && (
        <div className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-4 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <div className="flex h-full flex-col rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 sm:p-6">
        <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Tren per Kategori
        </h2>

        {loading ? (
          <div className="space-y-4">
            {!hasExternalFilter && (
              <div className="flex gap-2">
                <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
                <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
                <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
              </div>
            )}
            <div className="h-[260px] sm:h-[350px] animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
          </div>
        ) : (
          <>
            {!hasExternalFilter && (
              <div className="mb-4 flex flex-wrap items-center gap-4">
                <div className="flex w-full sm:w-fit rounded-lg bg-slate-100 dark:bg-[#1B2622] p-1">
                  {[
                    { value: "thisMonth", label: "Bulan Ini" },
                    { value: "7days", label: "7 Hari" },
                    { value: "30days", label: "30 Hari" },
                    { value: "all", label: "Semua" },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setInternalFilter(opt.value)}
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
              </div>
            )}

            {pointCount === 0 ? (
              <div className="flex flex-1 items-center justify-center py-20 text-sm text-slate-500 dark:text-slate-400">
                Belum ada data untuk rentang waktu yang dipilih.
              </div>
            ) : (
              <>
                {hasTrend ? (
                <div className="h-[260px] w-full sm:h-[350px] min-h-[260px] min-w-0">
                  {mounted && (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={0}
                    minHeight={260}
                    initialDimension={{ width: 300, height: 260 }}
                  >
                    <LineChart
                      data={chartData}
                      margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.3} />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis
                        tickFormatter={formatCurrencyCompact}
                        tick={{ fontSize: 12 }}
                        width={56}
                      />
                      <Tooltip
                        formatter={(value, name) => [`Rp ${currency(value)}`, name]}
                        labelFormatter={(label, payload) => payload?.[0]?.payload.tooltipLabel ?? label}
                        contentStyle={{
                          backgroundColor: "var(--tooltip-bg)",
                          borderColor: "var(--tooltip-border)",
                          color: "var(--tooltip-color)",
                          borderRadius: "0.75rem",
                        }}
                      />
                      {allCategories.map((cat) => (
                        <Line
                          key={cat}
                          type="monotone"
                          dataKey={cat}
                          stroke={getColor(cat)}
                          strokeWidth={2}
                          name={cat}
                          connectNulls
                          hide={!visibleCategories[cat]}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                  )}
                </div>
                ) : (
                  <div className="flex flex-1 items-center justify-center py-20 text-center text-sm text-slate-500 dark:text-slate-400">
                    Data belum cukup untuk melihat tren.
                  </div>
                )}

                <div className="pt-4">
                  <p className="mb-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                    {hasTrend ? "Rata-rata per periode" : "Total per kategori"}
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {allCategories.map((cat) => {
                      const isVisible = visibleCategories[cat] !== false;
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() =>
                            setHiddenCategories((prev) => ({
                              ...prev,
                              [cat]: !prev[cat],
                            }))
                          }
                          aria-pressed={isVisible}
                          disabled={!hasTrend}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left transition ${
                            isVisible
                              ? "border-[#E4E6E1] dark:border-[#263530] bg-slate-50/70 dark:bg-[#1B2622]/70 opacity-100 hover:bg-slate-100 dark:hover:bg-[#1B2622]"
                              : "border-dashed border-slate-300 dark:border-slate-700 opacity-45 hover:opacity-75"
                          }`}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: getColor(cat) }}
                          />
                          <span
                            className="text-xs font-medium"
                            style={{ color: getColor(cat) }}
                          >
                            {cat}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {categoryValues[cat] == null ? "—" : formatCurrencyCompact(categoryValues[cat])}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
