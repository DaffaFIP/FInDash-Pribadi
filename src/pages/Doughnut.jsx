import { useMemo, useState, useId } from "react";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";

import { useFirestore } from "../context/FirestoreContext";
import { todayWIB } from "../utils/time";

export default function Doughnut({ filter: externalFilter }) {

  const { expense, mastercategory } = useFirestore();
  const expenses = expense.data;
  const masterCats = mastercategory.data;
  const loading = expense.loading || mastercategory.loading;
  const error = expense.error;
  const [showAllMobile, setShowAllMobile] = useState(false);
  const uid = useId();

  // FILTER DOUGHNUT CHART
  const [
    doughnutFilter,
    setDoughnutFilter,
  ] = useState("30days");
  const activeFilter = externalFilter ?? doughnutFilter;
  const hasExternalFilter = externalFilter !== undefined;

  // GENERIC FILTER FUNCTION
  const filterExpenses = (
    data,
    filter
  ) => {

    // PUBLIC DEMO
    // const now = new Date("2026-05-19");

    const toDayStart = (date) => {
      const day = new Date(date);
      day.setHours(0, 0, 0, 0);
      return day;
    };


    // use real time for production
    const today = toDayStart(todayWIB());

    // use fixed date for testing so data doesn't change daily
    // const today = toDayStart(new Date(2026, 4, 14));

    const isWithinDayRange = (item, daysBack) => {
      if (!item.Date) return false;
      const itemDay = toDayStart(item.Date);
      const rangeStart = new Date(today);
      rangeStart.setDate(today.getDate() - daysBack);
      return itemDay >= rangeStart && itemDay <= today;
    };

    if (filter === "thisMonth") {
      return data.filter((item) => {
        if (!item.Date) return false;
        return (
          item.Date.getMonth() === today.getMonth() &&
          item.Date.getFullYear() === today.getFullYear()
        );
      });
    }

    if (filter === "7days") {
      return data.filter((item) => isWithinDayRange(item, 7));
    }

    if (filter === "30days") {
      return data.filter((item) => isWithinDayRange(item, 30));
    }

    return data;
  };


  // FILTERED DATA DOUGHNUT
  const filteredDoughnutExpenses =
    useMemo(() => {

      return filterExpenses(
        expenses,
        activeFilter
      );

    }, [expenses, activeFilter]);

  // DOUGHNUT CHART DATA
  const doughnutData = useMemo(() => {

    const grouped =
      filteredDoughnutExpenses.reduce(
        (acc, item) => {

          const category =
            item.category || "Lainnya";

          acc[category] =
            (acc[category] || 0) +
            Number(item.amount);

          return acc;

        },
        {}
      );

    const total = Object.values(grouped)
      .reduce((a, b) => a + b, 0);

    const entries = Object.entries(grouped);
    // sort by highest amount
    entries.sort((a, b) => b[1] - a[1]);
    let accumulated = 0;

    const count = entries.length;
    const isLast = (i) => i === count - 1;

    return entries.map(
      ([label, amount], index) => {

        if (total === 0) {
          return {
            label,
            amount: 0,
            percentage: "0.0",
            squares: 0,
          };
        }

        const raw =
          (amount / total) * 100;

        let squareCount;

        // last category
        // ensure total is always exactly 100
        if (isLast(index)) {

          squareCount = 100 - accumulated;

        } else {

          squareCount = Math.round(raw);

          accumulated += squareCount;
        }

        return {
          label,
          amount,
          percentage:
            raw.toFixed(1),
          squares: squareCount,
        };
      }
    );

  }, [filteredDoughnutExpenses]);

  // raw hex colors for pie chart & legend icon badges
  const pieColors = useMemo(() => {
    const map = {};
    masterCats.forEach((c) => {
      map[c.name] = c.color;
    });
    return map;
  }, [masterCats]);

  // icon names for legend
  const categoryIcons = useMemo(() => {
    const map = {};
    masterCats.forEach((c) => {
      map[c.name] = c.icon || "";
    });
    return map;
  }, [masterCats]);

  const totalAmount = useMemo(
    () => doughnutData.reduce((s, d) => s + d.amount, 0),
    [doughnutData]
  );

  return (
    <div className="h-full w-full">
      {error && (
        <div className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-4 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* ========================= */}
      {/* DOUGHNUT CHART */}
      {/* ========================= */}

      <div className="flex h-full flex-col rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 sm:p-6">
        <h2 className="mb-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Distribusi Pengeluaran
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
        <div className="flex flex-1 flex-col items-center gap-6">
          {/* DONUT CHART */}
          <div className="relative flex h-[280px] w-[280px] shrink-0 items-center justify-center">
            {totalAmount === 0 ? (
              <div className="flex h-[240px] w-[240px] items-center justify-center rounded-full border-8 border-slate-100 dark:border-[#1B2622] text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada pengeluaran
              </div>
            ) : (
              <>
                <PieChart width={280} height={280}>
                  <defs>
                    {doughnutData.map((d, i) => (
                      <linearGradient key={i} id={`${uid}-doughnut-grad-${i}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={pieColors[d.label] || "#64748B"} stopOpacity={0.85} />
                        <stop offset="100%" stopColor={pieColors[d.label] || "#64748B"} stopOpacity={1} />
                      </linearGradient>
                    ))}
                  </defs>
                  <Pie
                    data={doughnutData.map((d) => ({ name: d.label, value: d.amount }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={120}
                    dataKey="value"
                    paddingAngle={2}
                    strokeWidth={0}
                    isAnimationActive={false}
                    startAngle={90}
                    endAngle={-270}
                  >
                    {doughnutData.map((entry, i) => (
                      <Cell key={i} fill={`url(#${uid}-doughnut-grad-${i})`} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`}
                    contentStyle={{
                      backgroundColor: "var(--tooltip-bg)",
                      borderColor: "var(--tooltip-border)",
                      color: "var(--tooltip-color)",
                      borderRadius: "0.75rem",
                    }}
                  />
                </PieChart>
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="px-4 text-center">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Total
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      Rp {totalAmount.toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>
                <div key={doughnutData.map((d) => d.label + d.amount).join("|")} className="pointer-events-none absolute inset-0">
                  {(() => {
                    if (totalAmount === 0) return null;
                    const cx = 140, cy = 140;
                    const innerR = 70, outerR = 120;
                    const midR = innerR + (outerR - innerR) / 2;
                    const paddingAngle = 2;
                    const N = doughnutData.length;
                    const totalContentAngle = 360 - N * paddingAngle;
                    let accumulated = 0;
                    return doughnutData.map((item) => {
                      const ratio = item.amount / totalAmount;
                      const contentAngle = ratio * totalContentAngle;
                      const midAngle = accumulated + contentAngle / 2;
                      accumulated += contentAngle + paddingAngle;
                      const iconName = categoryIcons[item.label];
                      if (!iconName || ratio < 0.06) return null;
                      const rad = (90 - midAngle) * (Math.PI / 180);
                      const x = cx + midR * Math.cos(rad);
                      const y = cy - midR * Math.sin(rad);
                      return (
                        <div
                          key={item.label}
                          className="absolute flex h-5 w-5 items-center justify-center rounded"
                          style={{
                            left: x,
                            top: y,
                            transform: "translate(-50%, -50%)",
                          }}
                        >
                          <i className={`fa-solid fa-${iconName} text-white`} style={{ fontSize: 11 }} aria-hidden="true" />
                        </div>
                      );
                    });
                  })()}
                </div>
              </>
            )}
          </div>

          {/* LEGEND */}
          <div className="w-full overflow-hidden rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A]">
            {!hasExternalFilter && (
              <div className="flex items-center justify-center border-b border-[#E4E6E1] dark:border-[#263530]">
                <div className="flex w-full bg-slate-100 dark:bg-[#1B2622] p-1">
                  {[
                    { value: "thisMonth", label: "Bulan Ini" },
                    { value: "7days", label: "7 Hari" },
                    { value: "30days", label: "30 Hari" },
                    { value: "all", label: "Semua" },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setDoughnutFilter(opt.value)}
                      className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs sm:text-sm font-medium transition ${
                        activeFilter === opt.value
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

            {doughnutData.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada pengeluaran untuk rentang waktu ini.
              </div>
            ) : (
              <div className="bg-[#E4E6E1] dark:bg-[#263530]">
                {/* Mobile: single column */}
                <div className="sm:hidden">
                  {doughnutData.slice(0, showAllMobile ? doughnutData.length : 5).map((item, i) => (
                    <div
                      key={item.label}
                      className={`flex items-center justify-between gap-2 bg-white dark:bg-[#141D1A] p-2.5 ${
                        i > 0 ? "border-t border-[#E4E6E1] dark:border-[#263530]" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                          style={{ backgroundColor: pieColors[item.label] || "#64748B" }}
                        >
                          {categoryIcons[item.label] ? (
                            <i className={`fa-solid fa-${categoryIcons[item.label]} text-xs`} aria-hidden="true" />
                          ) : null}
                        </div>
                        <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                          {item.label}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                          {item.percentage}%
                        </p>
                        <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                          Rp {Number(item.amount).toLocaleString("id-ID")}
                        </p>
                      </div>
                    </div>
                  ))}
                  {doughnutData.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllMobile(!showAllMobile)}
                      className="flex w-full items-center justify-between border-t border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] px-4 py-2.5 text-sm font-medium text-green-700 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300 transition"
                    >
                      <span>{showAllMobile ? "Sembunyikan" : `Lihat Semua (${doughnutData.length})`}</span>
                      <span>{showAllMobile ? "▲" : "▼"}</span>
                    </button>
                  )}
                </div>
                {/* Desktop: 2-column grid */}
                <div className="hidden sm:grid sm:grid-cols-2 gap-px">
                  {doughnutData.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 bg-white dark:bg-[#141D1A] p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                          style={{ backgroundColor: pieColors[item.label] || "#64748B" }}
                        >
                          {categoryIcons[item.label] ? (
                            <i className={`fa-solid fa-${categoryIcons[item.label]} text-xs`} aria-hidden="true" />
                          ) : null}
                        </div>
                        <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                          {item.label}
                        </span>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                          {item.percentage}%
                        </p>
                        <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                          Rp {Number(item.amount).toLocaleString("id-ID")}
                        </p>
                      </div>
                    </div>
                  ))}
                  {doughnutData.length % 2 === 1 && (
                    <div className="bg-white dark:bg-[#141D1A]" />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}