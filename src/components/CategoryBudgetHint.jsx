import { useMemo } from "react";
import { useFirestore } from "../context/FirestoreContext";
import { getCategoryLimitMap, projectExpenseImpact } from "../utils/budget";
import { parseLocalDate, todayWIB } from "../utils/time";

const formatIDR = (val) => Math.round(Number(val || 0)).toLocaleString("id-ID");

const STATUS_STYLES = {
  safe: {
    container:
      "border-green-200 bg-[#E8F3EC]/70 dark:border-green-900/60 dark:bg-green-950/30",
    bar: "bg-green-700 dark:bg-green-500",
    text: "text-green-800 dark:text-green-300",
  },
  warning: {
    container:
      "border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/30",
    bar: "bg-amber-500 dark:bg-amber-400",
    text: "text-amber-800 dark:text-amber-300",
  },
  exceeded: {
    container:
      "border-rose-200 bg-rose-50/80 dark:border-rose-900/60 dark:bg-rose-950/30",
    bar: "bg-rose-600 dark:bg-rose-500",
    text: "text-rose-700 dark:text-rose-300",
  },
};

export default function CategoryBudgetHint({
  categoryName,
  amount,
  dateValue,
  previousAmount = 0,
  previousCategory = "",
  previousDate = null,
}) {
  const { mastercategory, expense } = useFirestore();

  const hintState = useMemo(() => {
    const trimmedCategory = String(categoryName || "").trim();
    if (!trimmedCategory) return null;

    const targetDate = parseLocalDate(dateValue) || todayWIB();
    const targetYear = targetDate.getFullYear();
    const targetMonth = targetDate.getMonth();

    const limitMap = getCategoryLimitMap(
      mastercategory?.data || [],
      expense?.data || [],
      targetYear,
      targetMonth
    );

    const lowerCategory = trimmedCategory.toLowerCase();
    const limitItem =
      limitMap[trimmedCategory] ||
      Object.values(limitMap).find(
        (item) => item.name.trim().toLowerCase() === lowerCategory
      ) ||
      null;

    if (!limitItem || limitItem.limit <= 0) {
      return { unlimited: true };
    }

    const prevDate = parseLocalDate(previousDate);
    const sameCategory =
      lowerCategory === String(previousCategory || "").trim().toLowerCase();
    const sameMonth =
      Boolean(prevDate) &&
      prevDate.getFullYear() === targetYear &&
      prevDate.getMonth() === targetMonth;
    const effectivePrev =
      Number(previousAmount || 0) > 0 && sameCategory && sameMonth
        ? Number(previousAmount || 0)
        : 0;

    const numericAmount = Number(amount || 0);
    const hasInputAmount = Number.isFinite(numericAmount) && numericAmount > 0;
    const impact = hasInputAmount
      ? projectExpenseImpact(limitItem, numericAmount, effectivePrev)
      : null;

    const monthLabel = targetDate.toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });

    return {
      unlimited: false,
      limitItem,
      impact,
      hasInputAmount,
      monthLabel,
    };
  }, [
    amount,
    categoryName,
    dateValue,
    expense?.data,
    mastercategory?.data,
    previousAmount,
    previousCategory,
    previousDate,
  ]);

  if (!hintState) return null;

  if (hintState.unlimited) {
    return (
      <p className="mt-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
        Kategori ini belum memiliki limit bulanan.
      </p>
    );
  }

  const { limitItem, impact, hasInputAmount, monthLabel } = hintState;
  const activeStatus = hasInputAmount ? impact.statusAfter : limitItem.status;
  const activePercent = hasInputAmount ? impact.afterPercent : limitItem.percent;
  const style = STATUS_STYLES[activeStatus] || STATUS_STYLES.safe;
  const barWidth = Math.min(100, Math.max(0, activePercent));

  return (
    <div
      className={`mt-2 rounded-xl border px-3 py-2.5 text-xs transition ${style.container}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1 text-slate-700 dark:text-slate-200">
        <span>
          Sisa limit <strong className="font-semibold">{limitItem.name}</strong> ({monthLabel}):
        </span>
        <span className="font-mono font-semibold tabular-nums">
          {limitItem.remaining < 0
            ? `-Rp ${formatIDR(Math.abs(limitItem.remaining))}`
            : `Rp ${formatIDR(limitItem.remaining)}`}{" "}
          <span className="font-normal text-slate-500 dark:text-slate-400">
            dari Rp {formatIDR(limitItem.limit)}
          </span>
        </span>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/70">
        <div
          className={`h-full rounded-full transition-all duration-200 ${style.bar}`}
          style={{ width: `${barWidth}%` }}
        />
      </div>

      {hasInputAmount && (
        <p className={`mt-1.5 font-medium tabular-nums ${style.text}`}>
          {impact.statusAfter === "exceeded"
            ? `Melebihi limit kategori sebesar Rp ${formatIDR(impact.overBy)}`
            : impact.statusAfter === "warning"
              ? `Mendekati limit (${impact.afterPercent}% terpakai) — sisa Rp ${formatIDR(impact.afterRemaining)}`
              : `Setelah transaksi ini: sisa Rp ${formatIDR(impact.afterRemaining)}`}
        </p>
      )}
    </div>
  );
}
