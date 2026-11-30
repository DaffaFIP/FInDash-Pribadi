import { useState } from "react";
import FinanceChart from "./FinanceChart";
import CategoryChart from "./CategoryChart";
import Doughnut from "./Doughnut";

const PERIOD_OPTIONS = [
  { value: "thisMonth", label: "Bulan Ini" },
  { value: "7days", label: "7 Hari" },
  { value: "30days", label: "30 Hari" },
  { value: "all", label: "Semua" },
];

export default function Analytics() {
  const [periodFilter, setPeriodFilter] = useState("30days");

  return (
    <div className="p-3 sm:p-6 transition-colors">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Analisis
          </h1>

          <div
            role="group"
            aria-label="Filter periode analisis"
            className="flex w-full sm:w-fit rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-slate-100 dark:bg-[#1B2622] p-1"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                type="button"
                key={opt.value}
                onClick={() => setPeriodFilter(opt.value)}
                aria-pressed={periodFilter === opt.value}
                className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition ${
                  periodFilter === opt.value
                    ? "bg-green-700 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Grafik Arus Kas */}
        <FinanceChart filter={periodFilter} />

        {/* Distribusi & Tren Kategori */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <CategoryChart filter={periodFilter} />
          <Doughnut filter={periodFilter} />
        </div>
      </div>
    </div>
  );
}
