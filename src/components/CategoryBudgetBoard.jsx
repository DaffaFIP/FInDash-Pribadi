import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useFirestore } from "../context/FirestoreContext";
import { calculateCategoryLimits } from "../utils/budget";
import { todayWIB } from "../utils/time";

const formatIDR = (val) => Math.round(Number(val || 0)).toLocaleString("id-ID");

const STATUS_BADGE = {
  safe: "bg-[#E8F3EC] text-green-800 dark:bg-green-950/60 dark:text-green-300",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  exceeded: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
};

const STATUS_BAR = {
  safe: "bg-[#15803D] dark:bg-green-500",
  warning: "bg-[#D97706] dark:bg-amber-400",
  exceeded: "bg-[#DC2626] dark:bg-rose-500",
};

export default function CategoryBudgetBoard({
  year,
  month,
  activeCategory = "",
  onSelectCategory,
}) {
  const { mastercategory, expense } = useFirestore();
  const loading = mastercategory?.loading || expense?.loading;

  const fallbackToday = todayWIB();
  const targetYear = year ?? fallbackToday.getFullYear();
  const targetMonth = month ?? fallbackToday.getMonth();

  const monthLabel = useMemo(() => {
    return new Date(targetYear, targetMonth, 1).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });
  }, [targetYear, targetMonth]);

  const limitedCategories = useMemo(() => {
    const all = calculateCategoryLimits(
      mastercategory?.data || [],
      expense?.data || [],
      targetYear,
      targetMonth
    );
    return all
      .filter((item) => item.limit > 0)
      .sort((a, b) => {
        if (b.percent !== a.percent) return b.percent - a.percent;
        return b.spent - a.spent;
      });
  }, [mastercategory?.data, expense?.data, targetYear, targetMonth]);

  const isInteractive = typeof onSelectCategory === "function";

  return (
    <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-5 transition-colors">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 capitalize">
            Limit Pengeluaran Kategori ({monthLabel})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isInteractive
              ? "Klik kategori untuk memfilter daftar transaksi di bawah"
              : "Perbandingan pemakaian terhadap limit bulanan masing-masing kategori"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isInteractive && activeCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory(activeCategory)}
              className="rounded-lg border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-green-700 transition"
            >
              Reset Filter ({activeCategory})
            </button>
          )}
          <Link
            to="/login"
            className="text-xs font-semibold text-green-700 dark:text-green-400 hover:underline"
          >
            Atur Limit
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
        </div>
      ) : limitedCategories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/60 dark:bg-[#0C1210]/50 px-4 py-6 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Belum ada kategori yang memiliki limit pengeluaran bulanan.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tetapkan batas pengeluaran bulanan per pos kategori untuk memantau sisa anggaran secara otomatis.{" "}
            <Link
              to="/login"
              className="font-semibold text-green-700 dark:text-green-400 hover:underline"
            >
              Atur limit di Admin
            </Link>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {limitedCategories.map((item) => {
            const isActive = Boolean(activeCategory) && activeCategory === item.name;
            const barWidth = Math.min(100, Math.max(0, item.percent));
            const badgeClass = STATUS_BADGE[item.status] || STATUS_BADGE.safe;
            const barClass = STATUS_BAR[item.status] || STATUS_BAR.safe;

            const cardContent = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: item.color || "#15803D" }}
                    >
                      <i
                        className={`fa-solid fa-${item.icon || "tag"} text-xs`}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="min-w-0 text-left">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {Math.round(item.percent)}% terpakai
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${badgeClass}`}
                  >
                    {item.remaining < 0
                      ? `Melebihi Rp ${formatIDR(Math.abs(item.remaining))}`
                      : `Sisa Rp ${formatIDR(item.remaining)}`}
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <p className="mt-2 text-left font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Terpakai Rp {formatIDR(item.spent)} / Rp {formatIDR(item.limit)}
                </p>
              </>
            );

            const baseCardClass = `w-full rounded-xl border p-3.5 transition ${
              isActive
                ? "border-green-700 bg-[#E8F3EC]/60 dark:border-green-500 dark:bg-green-950/35 ring-1 ring-green-700/30"
                : "border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/50 dark:bg-[#0C1210]/40"
            }`;

            return isInteractive ? (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectCategory(item.name)}
                className={`${baseCardClass} cursor-pointer hover:border-green-600/70 dark:hover:border-green-600/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600/40`}
              >
                {cardContent}
              </button>
            ) : (
              <div key={item.id} className={baseCardClass}>
                {cardContent}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
