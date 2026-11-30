import { useMemo, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";
import { formatCurrencyCompact } from "../utils/budget";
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
        category: "Pemasukan",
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

    const totalCells = Math.ceil((firstDay + totalDays) / 7) * 7;
    const trailingDays = totalCells - cells.length;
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
    <div className="bg-[#F7F6F2] p-3 sm:p-6 dark:bg-[#0C1210] transition-colors">
      <div className="mx-auto max-w-6xl space-y-5">
        {error && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-4 text-center text-sm text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
          {/* Calendar Grid Section */}
          <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-3.5 sm:p-6 shadow-xs overflow-hidden">
            {loading && (
              <div className="mb-4 space-y-3" aria-label="Memuat kalender">
                <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-[#1B2622]" />
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 7 }, (_, index) => (
                    <div
                      key={index}
                      className="h-14 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]"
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
                  aria-label="Bulan sebelumnya"
                  onClick={() => changeMonth(-1)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] text-slate-600 dark:text-slate-300 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 active:scale-95 transition cursor-pointer"
                >
                  &#8249;
                </button>
                <h2 className="text-base sm:text-lg font-bold capitalize text-slate-900 dark:text-slate-100">
                  {monthLabel}
                </h2>
                <button
                  type="button"
                  aria-label="Bulan berikutnya"
                  onClick={() => changeMonth(1)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#1B2622] text-slate-600 dark:text-slate-300 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 active:scale-95 transition cursor-pointer"
                >
                  &#8250;
                </button>
              </div>

              {/* Day of Week Headers */}
              <div className="mb-2 grid grid-cols-7 text-center text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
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
                      className={`relative flex min-h-[3.25rem] md:h-20 lg:h-[84px] w-full min-w-0 flex-col justify-between overflow-hidden rounded-lg p-1.5 text-left text-[11px] md:text-xs transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? "ring-2 ring-green-700 dark:ring-green-500 bg-green-50 dark:bg-green-950/40"
                          : "border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/60 dark:bg-[#1B2622]/70 hover:border-green-600/60"
                      } ${
                        isToday && !isSelected
                          ? "ring-2 ring-green-600/70 ring-offset-1 dark:ring-offset-[#141D1A]"
                          : ""
                      }`}
                    >
                      <span
                        className={`text-[11px] sm:text-xs font-semibold ${
                          isSelected
                            ? "text-green-800 dark:text-green-300"
                            : "text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {date.getDate()}
                      </span>
                      {(hasExp || hasInc) && (
                        <div className="mt-auto flex w-full min-w-0 flex-col gap-0 font-mono text-[9px] leading-tight tabular-nums sm:text-[10px] md:gap-0.5">
                          {hasExp && (
                            <span className="truncate text-rose-600 dark:text-rose-400 font-semibold">
                              {formatCurrencyCompact(totals.expense)}
                            </span>
                          )}
                          {hasInc && (
                            <span className="truncate text-teal-600 dark:text-teal-400 font-semibold">
                              {formatCurrencyCompact(totals.income)}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  ) : (
                    <div
                      key={key}
                      className="flex min-h-[3.25rem] md:h-20 lg:h-[84px] w-full min-w-0 flex-col rounded-lg border border-dashed border-[#E4E6E1]/70 dark:border-[#263530]/60 bg-[#F7F6F2]/40 dark:bg-[#0C1210]/40 p-1.5 text-left text-[11px] md:text-xs text-slate-400/70 dark:text-slate-600"
                      aria-hidden="true"
                    >
                      <span className="text-[11px] sm:text-xs">{date.getDate()}</span>
                    </div>
                  );
                })}
              </div>

              {/* Legend & Unit Note */}
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-[#E4E6E1] dark:border-[#263530] pt-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Pengeluaran
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                    Pemasukan
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  *Nominal ringkas (cth: 38rb = Rp 38.000, 9,4 jt = Rp 9.400.000)
                </span>
              </div>
            </div>
          </section>

          {/* Selected Date Details */}
          <div className="space-y-5 min-w-0">
            <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 sm:p-6 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                  {formatDate(selectedDate)}
                </h2>
                {dateKey(selectedDate) !== dateKey(today) && (
                  <button
                    type="button"
                    onClick={jumpToToday}
                    className="shrink-0 rounded-xl border border-green-300 bg-white px-3 py-1.5 text-xs font-semibold text-green-700 transition hover:bg-green-50 active:scale-95 dark:border-green-700/60 dark:bg-[#1B2622] dark:text-green-400 dark:hover:bg-green-950/40 cursor-pointer"
                  >
                    Hari Ini
                  </button>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/60 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Pengeluaran
                  </p>
                  <p className="mt-1 font-mono text-base sm:text-lg font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                    -Rp {formatCurrency(expenseTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-teal-200/70 bg-teal-50/60 p-3.5 dark:border-teal-900/50 dark:bg-teal-950/20">
                  <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                    Pemasukan
                  </p>
                  <p className="mt-1 font-mono text-base sm:text-lg font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                    +Rp {formatCurrency(incomeTotal)}
                  </p>
                </div>
              </div>
            </section>

            {loading && (
              <div
                className="space-y-3 rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 shadow-xs sm:p-6"
                aria-label="Memuat transaksi"
              >
                <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-[#1B2622]" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
                <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-[#1B2622]" />
              </div>
            )}

            {selectedRecords.length === 0 && !loading ? (
              <div className="rounded-2xl border border-dashed border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-8 text-center text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                Tidak ada transaksi pada tanggal ini.
              </div>
            ) : selectedRecords.length > 0 ? (
              <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-4 shadow-xs sm:p-6">
                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Daftar Transaksi ({selectedRecords.length})
                </h3>

                {/* Desktop Table View */}
                <div className="hidden md:block">
                  <table className="w-full border-collapse">
                    <thead className="border-b border-[#E4E6E1] dark:border-[#263530]">
                      <tr>
                        <th className="py-2.5 pr-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Transaksi
                        </th>
                        <th className="py-2.5 px-2 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          Tipe
                        </th>
                        <th className="py-2.5 pl-3 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          Nominal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6E1] dark:divide-[#263530]">
                      {selectedRecords.map((record) => (
                        <tr
                          key={`${record.type}-${record.id}`}
                          className="hover:bg-[#F7F6F2]/70 dark:hover:bg-[#1B2622]/60"
                        >
                          <td className="py-3 pr-3 align-top">
                            <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-200">
                              {record.title}
                            </p>
                            <span className="mt-1 inline-block rounded bg-[#F7F6F2] dark:bg-[#1B2622] border border-[#E4E6E1] dark:border-[#263530] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              {record.category}
                            </span>
                          </td>
                          <td className="py-3 px-2 align-top text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {record.type === "expense" ? "Pengeluaran" : "Pemasukan"}
                          </td>
                          <td
                            className={`py-3 pl-3 align-top text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                              record.type === "expense"
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-teal-600 dark:text-teal-400"
                            }`}
                          >
                            {record.type === "expense" ? "-" : "+"}Rp{" "}
                            {formatCurrency(record.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="space-y-2.5 md:hidden">
                  {selectedRecords.map((record) => (
                    <div
                      key={`${record.type}-${record.id}`}
                      className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/60 dark:bg-[#1B2622]/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {record.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {formatShortDate(record.Date)}
                          </p>
                        </div>
                        <p
                          className={`shrink-0 font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                            record.type === "expense"
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-teal-600 dark:text-teal-400"
                          }`}
                        >
                          {record.type === "expense" ? "-" : "+"}Rp{" "}
                          {formatCurrency(record.amount)}
                        </p>
                      </div>
                      <div className="mt-2 flex gap-1.5 text-xs">
                        <span className="rounded-md bg-white dark:bg-[#141D1A] border border-[#E4E6E1] dark:border-[#263530] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {record.category}
                        </span>
                        <span className="rounded-md bg-white dark:bg-[#141D1A] border border-[#E4E6E1] dark:border-[#263530] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {record.type === "expense" ? "Pengeluaran" : "Pemasukan"}
                        </span>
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
