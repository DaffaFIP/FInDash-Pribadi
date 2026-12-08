import { calculateCategoryLimits } from "./budget.js";
import { parseLocalDate, toLocalDateInputValue } from "./time.js";

export function runAiTool(name, args, { expenses = [], incomes = [], categories = [] } = {}) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return { error: "Argumen tidak valid" };
  if (!["get_summary", "list_transactions", "get_category_budgets"].includes(name)) return { error: "Tool tidak dikenal" };
  if (name === "get_category_budgets") {
    if (typeof args.month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) return { error: "Bulan tidak valid" };
    const [year, month] = args.month.split("-").map(Number);
    return calculateCategoryLimits(categories.filter((x) => !x._pending), expenses.filter((x) => !x._pending), year, month - 1)
      .map(({ name: categoryName, limit, spent, remaining, status }) => ({ name: categoryName, limit, spent, remaining, status }));
  }
  for (const key of ["start_date", "end_date"]) {
    if (args[key] !== undefined && (typeof args[key] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(args[key]) || !parseLocalDate(args[key]))) return { error: `Tanggal ${key} tidak valid` };
  }
  if (args.start_date && args.end_date && args.start_date > args.end_date) return { error: "Rentang tanggal tidak valid" };
  if (name === "get_summary" && !["category", "month", "type"].includes(args.group_by)) return { error: "group_by tidak valid" };
  if (name === "list_transactions" && ((args.type !== undefined && !["expense", "income"].includes(args.type)) || (args.sort !== undefined && !["date", "amount"].includes(args.sort)) || (args.limit !== undefined && !Number.isInteger(args.limit)) || (args.category !== undefined && typeof args.category !== "string") || (args.search !== undefined && typeof args.search !== "string"))) return { error: "Argumen pencarian tidak valid" };
  const transactions = [...expenses.map((item) => ({ item, type: "expense" })), ...incomes.map((item) => ({ item, type: "income" }))]
    .filter(({ item }) => !item._pending)
    .map(({ item, type }) => ({ date: toLocalDateInputValue(item.Date), type, category: String(item.category || ""), title: String(item.title || ""), amount: Number(item.amount) || 0 }))
    .filter((row) => (!args.start_date || row.date >= args.start_date) && (!args.end_date || (row.date && row.date <= args.end_date)));
  if (name === "list_transactions") {
    const rows = transactions.filter((row) => (!args.type || row.type === args.type) && (!args.category || row.category.toLowerCase() === args.category.toLowerCase()) && (!args.search || `${row.title} ${row.category}`.toLowerCase().includes(args.search.toLowerCase())))
      .sort((a, b) => args.sort === "amount" ? b.amount - a.amount : b.date.localeCompare(a.date));
    return { total_matched: rows.length, rows: rows.slice(0, Math.max(1, Math.min(50, args.limit ?? 20))).map((row) => `${row.date}|${row.type === "expense" ? "E" : "I"}|${row.category}|${row.title}|${row.amount}`) };
  }
  const groups = Object.create(null);
  const totals = { income: 0, expense: 0 };
  for (const row of transactions) {
    const key = args.group_by === "month" ? (row.date.slice(0, 7) || "Tidak diketahui") : args.group_by === "type" ? row.type : (row.category || (row.type === "income" ? "Pemasukan" : "Tanpa kategori"));
    groups[key] ||= { income: 0, expense: 0 };
    groups[key][row.type] += row.amount;
    totals[row.type] += row.amount;
  }
  return { groups, totals };
}
