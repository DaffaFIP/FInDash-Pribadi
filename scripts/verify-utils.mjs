import assert from "node:assert/strict";
import { toLocalDateInputValue, parseLocalDate } from "../src/utils/time.js";
import {
  calculateCategoryLimits,
  getCategoryLimitMap,
  projectExpenseImpact,
  formatCurrencyCompact,
} from "../src/utils/budget.js";

// 1. toLocalDateInputValue avoids UTC -1 day shift around midnight local time
{
  const earlyMorning = new Date(2026, 10, 1, 0, 5); // 2026-11-01 00:05 local
  assert.equal(toLocalDateInputValue(earlyMorning), "2026-11-01");
  assert.equal(toLocalDateInputValue("2026-11-01"), "2026-11-01");
  assert.equal(
    toLocalDateInputValue({ toDate: () => new Date(2026, 10, 1, 0, 10) }),
    "2026-11-01"
  );
  assert.equal(toLocalDateInputValue(null), "");
}

// 2. parseLocalDate parses YYYY-MM-DD to local noon without UTC day shift
{
  const parsed = parseLocalDate("2026-11-01");
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 10); // November (0-indexed)
  assert.equal(parsed.getDate(), 1);
  assert.equal(parsed.getHours(), 12);

  // Excel serial number 46327 corresponds to 2026-11-01
  const fromExcel = parseLocalDate(46327);
  assert.equal(fromExcel.getFullYear(), 2026);
  assert.equal(fromExcel.getMonth(), 10);
  assert.equal(fromExcel.getDate(), 1);
}

// 3. calculateCategoryLimits & getCategoryLimitMap
{
  const categories = [
    { id: "c1", name: "Pangan", color: "#15803D", icon: "utensils", limit: 1000000 },
    { id: "c2", name: "Transport", color: "#0D9488", icon: "car", limit: 0 },
    { id: "c3", name: "Hiburan", color: "#E11D48", icon: "film" }, // undefined limit
  ];

  const expenses = [
    { id: "e1", category: "Pangan", amount: 500000, Date: new Date(2026, 10, 2, 12, 0) },
    { id: "e2", category: "Pangan", amount: 350000, Date: "2026-11-15" },
    // Different month — must NOT be counted in November (month 10)
    { id: "e3", category: "Pangan", amount: 200000, Date: new Date(2026, 9, 31, 23, 0) },
    { id: "e4", category: "Transport", amount: 120000, Date: new Date(2026, 10, 5, 10, 0) },
  ];

  const limits = calculateCategoryLimits(categories, expenses, 2026, 10);
  assert.equal(limits.length, 3);

  const pangan = limits.find((item) => item.name === "Pangan");
  assert.ok(pangan);
  assert.equal(pangan.limit, 1000000);
  assert.equal(pangan.spent, 850000);
  assert.equal(pangan.remaining, 150000);
  assert.equal(pangan.percent, 85);
  assert.equal(pangan.status, "warning");

  const transport = limits.find((item) => item.name === "Transport");
  assert.ok(transport);
  assert.equal(transport.limit, 0);
  assert.equal(transport.spent, 120000);
  assert.equal(transport.status, "unlimited");

  const hiburan = limits.find((item) => item.name === "Hiburan");
  assert.ok(hiburan);
  assert.equal(hiburan.limit, 0);
  assert.equal(hiburan.status, "unlimited");

  const map = getCategoryLimitMap(categories, expenses, 2026, 10);
  assert.equal(map.Pangan.remaining, 150000);
  assert.equal(map.Transport.status, "unlimited");
}

// 4. projectExpenseImpact (new expense exceeding limit)
{
  const limitItem = {
    name: "Pangan",
    limit: 500000,
    spent: 400000,
    remaining: 100000,
    percent: 80,
    status: "warning",
  };
  const impact = projectExpenseImpact(limitItem, 150000);
  assert.equal(impact.hasLimit, true);
  assert.equal(impact.limit, 500000);
  assert.equal(impact.currentRemaining, 100000);
  assert.equal(impact.afterRemaining, -50000);
  assert.equal(impact.statusAfter, "exceeded");
  assert.equal(impact.overBy, 50000);
}

// 5. projectExpenseImpact on edit (previousAmount 100000 -> newAmount 120000 adds net delta 20000)
{
  const limitItem = {
    name: "Pangan",
    limit: 500000,
    spent: 400000,
    remaining: 100000,
    percent: 80,
    status: "warning",
  };
  const impact = projectExpenseImpact(limitItem, 120000, 100000);
  assert.equal(impact.hasLimit, true);
  assert.equal(impact.afterRemaining, 80000);
  assert.equal(impact.afterPercent, 84);
  assert.equal(impact.statusAfter, "warning");
  assert.equal(impact.overBy, 0);

  const unlimitedImpact = projectExpenseImpact({ limit: 0, spent: 50000 }, 25000);
  assert.equal(unlimitedImpact.hasLimit, false);
  assert.equal(unlimitedImpact.statusAfter, "unlimited");
  assert.equal(unlimitedImpact.overBy, 0);
}

// 6. formatCurrencyCompact
{
  assert.equal(formatCurrencyCompact(38000), "38rb");
  assert.equal(formatCurrencyCompact(9400000), "9,4 jt");
  assert.equal(formatCurrencyCompact(0), "0");
}

console.log("All assertions passed.");
