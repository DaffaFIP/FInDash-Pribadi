import { parseLocalDate, todayWIB } from "./time.js";

const resolveStatus = (limit, spent) => {
  if (limit <= 0) return "unlimited";
  const rawPercent = (spent / limit) * 100;
  if (rawPercent >= 100) return "exceeded";
  if (rawPercent >= 80) return "warning";
  return "safe";
};

/**
 * Calculate monthly spending vs category limit for a given (year, month).
 * Month is 0-indexed (0 = Jan, 10 = Nov) matching Date.prototype.getMonth().
 */
export const calculateCategoryLimits = (
  categories = [],
  expenses = [],
  year,
  month
) => {
  const fallbackToday = todayWIB();
  const targetYear = year ?? fallbackToday.getFullYear();
  const targetMonth = month ?? fallbackToday.getMonth();

  const spentByCategory = new Map();
  for (const exp of expenses || []) {
    const expDate = parseLocalDate(exp?.Date ?? exp?.date);
    if (
      !expDate ||
      expDate.getFullYear() !== targetYear ||
      expDate.getMonth() !== targetMonth
    ) {
      continue;
    }

    const amount = Number(exp?.amount || 0);
    if (!Number.isFinite(amount)) continue;

    const key = String(exp?.category || "").trim().toLowerCase();
    if (!key) continue;

    spentByCategory.set(key, (spentByCategory.get(key) || 0) + amount);
  }

  return (categories || []).map((cat) => {
    const name = String(cat?.name || "");
    const key = name.trim().toLowerCase();
    const limit = Math.max(0, Number(cat?.limit || 0) || 0);
    const spent = spentByCategory.get(key) || 0;
    const remaining = limit > 0 ? limit - spent : 0;
    const rawPercent = limit > 0 ? (spent / limit) * 100 : 0;
    const percent = limit > 0 ? Math.round(rawPercent * 10) / 10 : 0;
    const status = resolveStatus(limit, spent);

    return {
      id: cat?.id ?? key,
      name,
      color: cat?.color || "#15803D",
      icon: cat?.icon || "tag",
      limit,
      spent,
      remaining,
      percent,
      status,
    };
  });
};

export const getCategoryLimitMap = (
  categories = [],
  expenses = [],
  year,
  month
) => {
  const items = calculateCategoryLimits(categories, expenses, year, month);
  const map = {};
  for (const item of items) {
    if (item.name) {
      map[item.name] = item;
    }
  }
  return map;
};

/**
 * Project the remaining monthly category limit after adding or editing an expense.
 * When editing, pass previousAmount so only the net delta is applied.
 */
export const projectExpenseImpact = (
  limitItem,
  newAmount,
  previousAmount = 0
) => {
  const limit = Math.max(0, Number(limitItem?.limit || 0) || 0);
  if (!limitItem || limit <= 0) {
    return {
      hasLimit: false,
      limit: 0,
      currentRemaining: 0,
      afterRemaining: 0,
      afterPercent: 0,
      statusAfter: "unlimited",
      overBy: 0,
    };
  }

  const currentSpent = Math.max(0, Number(limitItem.spent || 0) || 0);
  const prev = Math.max(0, Number(previousAmount || 0) || 0);
  const next = Math.max(0, Number(newAmount || 0) || 0);

  const currentRemaining = limit - currentSpent;
  const afterSpent = Math.max(0, currentSpent - prev + next);
  const afterRemaining = limit - afterSpent;
  const rawAfterPercent = (afterSpent / limit) * 100;
  const afterPercent = Math.round(rawAfterPercent * 10) / 10;
  const statusAfter = resolveStatus(limit, afterSpent);
  const overBy = afterRemaining < 0 ? Math.abs(afterRemaining) : 0;

  return {
    hasLimit: true,
    limit,
    currentRemaining,
    afterRemaining,
    afterPercent,
    statusAfter,
    overBy,
  };
};

export const formatCurrencyCompact = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  const sign = num < 0 ? "-" : "";
  const abs = Math.abs(num);

  if (abs >= 1_000_000_000) {
    const formatted = (abs / 1_000_000_000).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    });
    return `${sign}${formatted} M`;
  }
  if (abs >= 1_000_000) {
    const formatted = (abs / 1_000_000).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    });
    return `${sign}${formatted} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`;
  }
  return `${sign}${Math.round(abs)}`;
};
