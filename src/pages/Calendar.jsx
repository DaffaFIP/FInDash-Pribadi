import { useMemo, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";
import { todayWIB } from "../utils/time";

const dateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isValidDate = (value) =>
  value instanceof Date && !Number.isNaN(value.getTime());

const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();

const formatCurrency = (value) => Number(value).toLocaleString("id-ID");

const formatDate = (date) =>
  date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formatShortDate = (date) =>
  date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Format: 38rb (for 38.000), 355rb (for 355.000), 9.4 jt (for 9.400.000) - without +/- prefix
const formatCalendarShort = (value) => {
  const abs = Math.abs(value);
  if (abs >= 1000000) {
    const formatted = (abs / 1000000).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    });
    return `${formatted} jt`;
  }
  if (abs >= 1000) {
    return `${Math.round(abs / 1000)}rb`;
  }
  return `${abs}`;
};

export default function Calendar() {
  const { expense, income } = useFirestore();
  const today = todayWIB();
  const [selectedDate, setSelectedDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [visibleMonth, setVisibleMonth] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const records = useMemo(() => {
    const expenseRecords = (expense.data || [])
      .filter((item) => isValidDate(item.Date))
      .map((item) => ({
        id: item.id,
        title: item.title,
        amount: Number(item.amount) || 0,
        Date: item.Date,
        category: item.category,
        type: "expense",
        dateKey: dateKey(item.Date),
      }));
    const incomeRecords = (income.data || [])
      .filter((item) => isValidDate(item.Date))
      .map((item) => ({
        id: item.id,
        title: item.title,
        amount: Number(item.amount) || 0,
        Date: item.Date,
        category: "Income",
        type: "income",
        dateKey: dateKey(item.Date),
      }));
    return [...expenseRecords, ...incomeRecords];
  }, [expense.data, income.data]);

  const dayTotals = useMemo(() => {
    const totals = {};
    for (const record of records) {
      if (!totals[record.dateKey]) {
        totals[record.dateKey] = { expense: 0, income: 0 };
      }
      totals[record.dateKey][record.type] += record.amount;
    }
    return totals;
  }, [records]);

  const selectedRecords = useMemo(() => {
    const key = dateKey(selectedDate);
    return records.filter((r) => r.dateKey === key);
  }, [records, selectedDate]);

  const { expenseTotal, incomeTotal } = useMemo(() => {
    let exp = 0;
    let inc = 0;
    for (const r of selectedRecords) {
      if (r.type === "expense") exp += r.amount;
      else inc += r.amount;
    }
    return { expenseTotal: exp, incomeTotal: inc };
  }, [selectedRecords]);

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = daysInMonth(year, month);
    const cells = [];

    const prevMonthDays = daysInMonth(year, month - 1);
    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push(new Date(year, month - 1, prevMonthDays - i));
    }

    for (let day = 1; day <= totalDays; day++) {
      cells.push(new Date(year, month, day));
    }

    const trailingDays = 42 - cells.length;
    for (let day = 1; day <= trailingDays; day++) {
      cells.push(new Date(year, month + 1, day));
    }

    return cells;
  }, [visibleMonth]);

  const changeMonth = (offset) => {
    setVisibleMonth((prev) => {
      const next = new Date(prev.getFullYear(), prev.getMonth() + offset, 1);
      const targetDay = selectedDate.getDate();
      const maxDay = daysInMonth(next.getFullYear(), next.getMonth());
      const clampedDay = Math.min(targetDay, maxDay);
      setSelectedDate(new Date(next.getFullYear(), next.getMonth(), clampedDay));
      return next;
    });
  };

  const monthLabel = visibleMonth.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const loading = expense.loading || income.loading;
  const error = expense.error || income.error;

  const jumpToToday = () => {
    const current = todayWIB();
    const localToday = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate()
    );
    setSelectedDate(localToday);
    setVisibleMonth(new Date(localToday.getFullYear(), localToday.getMonth(), 1));
  };

  return (
    <div className="min-h-screen bg-slate-100 p-2.5 sm:p-6 dark:bg-slate-900 transition-colors">
      <div className="mx-auto max-w-6xl space-y-5">
        {error && (
          <div className="rounded-2xl bg-rose-50 p-4 text-center text-sm text-rose-600 dark:bg-rose-900/20 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Calendar Grid Section */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white p-3 sm:p-6 shadow-xs dark:bg-slate-900 overflow-hidden">
            {loading && (
              <div className="mb-4 space-y-3" aria-label="Loading calendar">
                <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 7 }, (_, index) => (
                    <div
                      key={index}
                      className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700"
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              {/* Month Header Controller */}
              <div className="mb-4 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => changeMonth(-1)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition"
                >
                  &#8249;
                </button>
                <h2 className="text-base sm:text-lg font-bold capitalize text-slate-800 dark:text-slate-100">
                  {monthLabel}
                </h2>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => changeMonth(1)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition"
                >
                  &#8250;
                </button>
              </div>

              {/* Day of Week Headers */}
              <div className="mb-2 grid grid-cols-7 text-center text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>

              {/* Dates Grid (7 Columns) */}
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {calendarCells.map((date) => {
                  const inMonth = date.getMonth() === visibleMonth.getMonth();
                  const key = dateKey(date);
                  const isSelected = key === dateKey(selectedDate);
                  const isToday = key === dateKey(today);
                  const totals = dayTotals[key];
                  const hasExp = totals && totals.expense > 0;
                  const hasInc = totals && totals.income > 0;

                  return inMonth ? (
                    <button
                      type="button"
                      key={key}
                      aria-label={`Pilih ${formatDate(date)}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDate(date)}
                      className={`relative flex min-h-[3.25rem] w-full min-w-0 flex-col justify-between overflow-hidden rounded-lg p-1 text-left text-[11px] transition active:scale-95 md:min-h-0 md:aspect-square md:p-1.5 md:text-xs ${
                        isSelected
                          ? "ring-2 ring-indigo-600 bg-indigo-50 dark:bg-indigo-950/40"
                          : "bg-slate-50 dark:bg-slate-800/60 hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600"
                      } ${isToday && !isSelected ? "ring-2 ring-indigo-400 ring-offset-1 dark:ring-offset-slate-900" : ""}`}
                    >
                      <span className={`text-[11px] sm:text-xs font-semibold ${isSelected ? "text-indigo-600 dark:text-indigo-300" : "text-slate-700 dark:text-slate-300"}`}>
                        {date.getDate()}
                      </span>
                      {(hasExp || hasInc) && (
                        <div className="mt-auto flex w-full min-w-0 flex-col gap-0 font-mono text-[9px] leading-tight tabular-nums sm:text-[10px] md:gap-0.5">
                          {hasExp && (
                            <span className="truncate text-rose-600 dark:text-rose-400 font-semibold">
                              {formatCalendarShort(totals.expense)}
                            </span>
                          )}
                          {hasInc && (
                            <span className="truncate text-emerald-600 dark:text-emerald-400 font-semibold">
                              {formatCalendarShort(totals.income)}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  ) : (
                    <div
                      key={key}
                      className="flex min-h-[3.25rem] w-full min-w-0 flex-col rounded-lg bg-slate-100/40 p-1 text-left text-[11px] text-slate-300 dark:bg-slate-900/30 dark:text-slate-700 md:min-h-0 md:aspect-square md:p-1.5 md:text-xs"
                      aria-hidden="true"
                    >
                      <span className="text-[11px] sm:text-xs">{date.getDate()}</span>
                    </div>
                  );
                })}
              </div>

              {/* Legend & Unit Note */}
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <div className="flex gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Pengeluaran
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Pemasukan
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 italic">
                  *Nominal ringkas (cth: 38rb = Rp 38.000, 9.4 jt = Rp 9.400.000)
                </span>
              </div>
            </div>
          </section>

          {/* Selected Date Details */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white p-4 sm:p-6 shadow-xs dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100 truncate">
                  {formatDate(selectedDate)}
                </h2>
                {dateKey(selectedDate) !== dateKey(today) && (
                  <button
                    type="button"
                    onClick={jumpToToday}
                    className="shrink-0 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 active:scale-95 dark:border-indigo-500/40 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                  >
                    Hari Ini
                  </button>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 dark:border-rose-950/50 dark:bg-rose-950/20">
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">Pengeluaran</p>
                  <p className="mt-1 font-mono text-base sm:text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                    -Rp {formatCurrency(expenseTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5 dark:border-emerald-950/50 dark:bg-emerald-950/20">
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Pemasukan</p>
                  <p className="mt-1 font-mono text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    +Rp {formatCurrency(incomeTotal)}
                  </p>
                </div>
              </div>
            </section>

            {loading && (
              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white p-4 shadow-xs dark:bg-slate-900 sm:p-6" aria-label="Memuat transaksi">
                <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
              </div>
            )}

            {selectedRecords.length === 0 && !loading ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                Tidak ada transaksi pada tanggal ini.
              </div>
            ) : selectedRecords.length > 0 ? (
              <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white p-4 shadow-xs dark:bg-slate-900 sm:p-6">
                <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Daftar Transaksi ({selectedRecords.length})
                </h3>

                {/* Desktop Table View */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse">
                    <thead className="border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        {["Judul", "Tanggal", "Kategori", "Tipe", "Nominal"].map((heading) => (
                          <th key={heading} className="p-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedRecords.map((record) => (
                        <tr key={`${record.type}-${record.id}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="p-3 text-sm font-medium text-slate-800 dark:text-slate-200">{record.title}</td>
                          <td className="p-3 text-xs text-slate-500 dark:text-slate-400">{formatShortDate(record.Date)}</td>
                          <td className="p-3 text-xs">
                            <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-600 dark:text-slate-300">
                              {record.category}
                            </span>
                          </td>
                          <td className="p-3 text-xs capitalize text-slate-500 dark:text-slate-400">
                            {record.type === "expense" ? "Pengeluaran" : "Pemasukan"}
                          </td>
                          <td className={`p-3 font-mono text-sm font-bold tabular-nums ${record.type === "expense" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                            {record.type === "expense" ? "-" : "+"}Rp {formatCurrency(record.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="space-y-2.5 md:hidden">
                  {selectedRecords.map((record) => (
                    <div key={`${record.type}-${record.id}`} className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{record.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{formatShortDate(record.Date)}</p>
                        </div>
                        <p className={`shrink-0 font-mono text-sm font-bold tabular-nums ${record.type === "expense" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                          {record.type === "expense" ? "-" : "+"}Rp {formatCurrency(record.amount)}
                        </p>
                      </div>
                      <div className="mt-2 flex gap-1.5 text-xs">
                        <span className="rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">{record.category}</span>
                        <span className="rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">{record.type === "expense" ? "Pengeluaran" : "Pemasukan"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
