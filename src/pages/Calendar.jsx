import { useMemo, useState } from "react";
import { useFirestore } from "../context/FirestoreContext";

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
  date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    weekday: "long",
    year: "numeric",
  });

const formatShortDate = (date) =>
  date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

export default function Calendar() {
  const { expense, income } = useFirestore();
  const today = new Date();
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

  const recordsByDate = useMemo(() => {
    return records.reduce((grouped, record) => {
      if (!grouped[record.dateKey]) grouped[record.dateKey] = [];
      grouped[record.dateKey].push(record);
      return grouped;
    }, {});
  }, [records]);

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    firstDay.setDate(firstDay.getDate() - firstDay.getDay());

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(firstDay);
      date.setDate(firstDay.getDate() + index);
      return date;
    });
  }, [visibleMonth]);

  const selectedRecords = recordsByDate[dateKey(selectedDate)] || [];
  const expenseTotal = selectedRecords
    .filter((record) => record.type === "expense")
    .reduce((total, record) => total + record.amount, 0);
  const incomeTotal = selectedRecords
    .filter((record) => record.type === "income")
    .reduce((total, record) => total + record.amount, 0);
  const monthLabel = visibleMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const loading = expense.loading || income.loading;
  const error = expense.error || income.error;

  const changeMonth = (offset) => {
    const nextMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + offset,
      1
    );
    const selectedDay = selectedDate.getDate();
    const nextDay = selectedDay <= daysInMonth(
      nextMonth.getFullYear(),
      nextMonth.getMonth()
    ) ? selectedDay : 1;
    setVisibleMonth(nextMonth);
    setSelectedDate(
      new Date(nextMonth.getFullYear(), nextMonth.getMonth(), nextDay)
    );
  };

  const jumpToToday = () => {
    const current = new Date();
    const localToday = new Date(
      current.getFullYear(),
      current.getMonth(),
      current.getDate()
    );
    setSelectedDate(localToday);
    setVisibleMonth(new Date(localToday.getFullYear(), localToday.getMonth(), 1));
  };

  return (
    <div className="min-h-screen bg-slate-100 p-3 dark:bg-slate-900 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Track your daily expenses and income.
            </p>
          </div>
          <button
            type="button"
            onClick={jumpToToday}
            className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 dark:border-indigo-500/40 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
          >
            Jump to today
          </button>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 p-4 text-center text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 shadow dark:bg-slate-800 sm:p-6">
          {loading && (
            <div className="mb-5 space-y-3" aria-label="Loading calendar">
              <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 7 }, (_, index) => (
                  <div
                    key={index}
                    className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-700"
                  />
                ))}
              </div>
            </div>
          )}
          <div className="rounded-xl">
              <div className="mb-5 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => changeMonth(-1)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                >
                  &#8249;
                </button>
                <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                  {monthLabel}
                </h2>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => changeMonth(1)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                >
                  &#8250;
                </button>
              </div>

              <div className="mb-2 grid grid-cols-7 text-center text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                {[
                  "Sun",
                  "Mon",
                  "Tue",
                  "Wed",
                  "Thu",
                  "Fri",
                  "Sat",
                ].map((day) => <span key={day}>{day}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {calendarCells.map((date) => {
                  const inMonth = date.getMonth() === visibleMonth.getMonth();
                  const key = dateKey(date);
                  const dayRecords = recordsByDate[key] || [];
                  const isSelected = key === dateKey(selectedDate);
                  const isToday = key === dateKey(today);

                  return inMonth ? (
                    <button
                      type="button"
                      key={key}
                      aria-label={`Select ${formatDate(date)}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedDate(date)}
                      className={`relative flex min-h-12 flex-col items-center justify-center rounded-lg text-sm transition sm:min-h-16 ${
                        isSelected
                          ? "bg-indigo-600 font-semibold text-white shadow"
                          : "text-slate-700 hover:bg-indigo-50 dark:text-slate-200 dark:hover:bg-slate-700"
                      } ${isToday && !isSelected ? "ring-2 ring-indigo-400 ring-inset" : ""}`}
                    >
                      {date.getDate()}
                      <span className="mt-1 flex h-1.5 gap-1">
                        {dayRecords.some((record) => record.type === "expense") && (
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                        )}
                        {dayRecords.some((record) => record.type === "income") && (
                          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                        )}
                      </span>
                    </button>
                  ) : (
                    <div
                      key={key}
                      className="flex min-h-12 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-300 dark:bg-slate-900/40 dark:text-slate-600 sm:min-h-16"
                      aria-hidden="true"
                    >
                      {date.getDate()}
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-red-500" />Expense</span>
                <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-green-500" />Income</span>
              </div>
          </div>
        </section>

        <div className="space-y-6">
        <section className="rounded-2xl bg-white p-5 shadow dark:bg-slate-800 sm:p-6">
              <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                {formatDate(selectedDate)}
              </h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-red-50 p-4 dark:bg-red-900/20">
                  <p className="text-sm text-red-600 dark:text-red-400">Expenses</p>
                  <p className="mt-1 text-xl font-semibold text-red-700 dark:text-red-300">-{formatCurrency(expenseTotal)}</p>
                </div>
                <div className="rounded-xl bg-green-50 p-4 dark:bg-green-900/20">
                  <p className="text-sm text-green-600 dark:text-green-400">Income</p>
                  <p className="mt-1 text-xl font-semibold text-green-700 dark:text-green-300">+{formatCurrency(incomeTotal)}</p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-4 dark:bg-indigo-900/20">
                  <p className="text-sm text-indigo-600 dark:text-indigo-400">Net</p>
                  <p className={`mt-1 text-xl font-semibold ${incomeTotal - expenseTotal >= 0 ? "text-indigo-700 dark:text-indigo-300" : "text-red-700 dark:text-red-300"}`}>
                    {incomeTotal - expenseTotal >= 0 ? "+" : "-"}{formatCurrency(Math.abs(incomeTotal - expenseTotal))}
                  </p>
                </div>
              </div>
        </section>

        {loading && (
          <div className="space-y-3 rounded-2xl bg-white p-4 shadow dark:bg-slate-800 sm:p-6" aria-label="Loading transactions">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
          </div>
        )}

        {selectedRecords.length === 0 && !loading ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                No transactions for this date.
              </div>
            ) : selectedRecords.length > 0 ? (
              <section className="rounded-2xl bg-white p-4 shadow dark:bg-slate-800 sm:p-6">
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse">
                    <thead className="border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        {["Title", "Date", "Category", "Type", "Amount"].map((heading) => (
                          <th key={heading} className="p-3 text-left text-sm font-semibold text-slate-600 dark:text-slate-300">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRecords.map((record) => (
                        <tr key={`${record.type}-${record.id}`} className="border-b border-slate-100 dark:border-slate-700/70">
                          <td className="p-3 text-slate-700 dark:text-slate-200">{record.title}</td>
                          <td className="p-3 text-slate-500 dark:text-slate-400">{formatShortDate(record.Date)}</td>
                          <td className="p-3 text-slate-500 dark:text-slate-400">{record.category}</td>
                          <td className="p-3 capitalize text-slate-500 dark:text-slate-400">{record.type}</td>
                          <td className={`p-3 font-semibold ${record.type === "expense" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                            {record.type === "expense" ? "-" : "+"}{formatCurrency(record.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="space-y-3 md:hidden">
                  {selectedRecords.map((record) => (
                    <div key={`${record.type}-${record.id}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800 dark:text-slate-100">{record.title}</p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{formatShortDate(record.Date)}</p>
                        </div>
                        <p className={`shrink-0 font-semibold ${record.type === "expense" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                          {record.type === "expense" ? "-" : "+"}{formatCurrency(record.amount)}
                        </p>
                      </div>
                      <div className="mt-3 flex gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-700">{record.category}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 capitalize dark:bg-slate-700">{record.type}</span>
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
