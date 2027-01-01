export const nowWIB = () => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 7 * 3600000);
};

export const todayWIB = () => {
  const d = nowWIB();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Parse a Date, Firestore Timestamp-like object, Excel serial number,
 * or "YYYY-MM-DD" string into a local Date anchored at 12:00:00 to prevent
 * UTC midnight timezone shifts (e.g. -1 day in WIB).
 */
export const parseLocalDate = (val) => {
  if (val === null || val === undefined || val === "") return null;

  if (typeof val?.toDate === "function") {
    const d = val.toDate();
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
  }

  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return new Date(val.getFullYear(), val.getMonth(), val.getDate(), 12, 0, 0, 0);
  }

  if (typeof val === "number") {
    if (!Number.isFinite(val)) return null;
    const utcDate = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (Number.isNaN(utcDate.getTime())) return null;
    return new Date(
      utcDate.getUTCFullYear(),
      utcDate.getUTCMonth(),
      utcDate.getUTCDate(),
      12,
      0,
      0,
      0
    );
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;

    const ymdMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
    if (ymdMatch) {
      const year = Number(ymdMatch[1]);
      const month = Number(ymdMatch[2]) - 1;
      const day = Number(ymdMatch[3]);
      const localDate = new Date(year, month, day, 12, 0, 0, 0);
      if (
        localDate.getFullYear() !== year ||
        localDate.getMonth() !== month ||
        localDate.getDate() !== day
      ) {
        return null;
      }
      return localDate;
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
      12,
      0,
      0,
      0
    );
  }

  return null;
};

/**
 * Format a Date/Timestamp/string/serial value as local "YYYY-MM-DD"
 * without calling toISOString() so local midnight never shifts -1 day.
 */
export const toLocalDateInputValue = (val) => {
  if (val === null || val === undefined || val === "") return "";

  if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }

  const date =
    typeof val?.toDate === "function"
      ? val.toDate()
      : val instanceof Date
        ? val
        : parseLocalDate(val);

  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const formatDayLabel = (d, withYear) =>
  `${d.getDate()} ${MONTHS_ID[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ""}`;

export const formatMonthLabel = (d) => `${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;

/** Label for the Monday–Sunday week ending on `sunday`, clipped to [min, max]. */
export const formatWeekLabel = (sunday, min, max, withYear) => {
  const monday = new Date(sunday);
  monday.setDate(sunday.getDate() - 6);
  const start = monday < min ? min : monday;
  const end = sunday > max ? max : sunday;

  if (start.getTime() === end.getTime()) return formatDayLabel(start, withYear);

  const sameYear = start.getFullYear() === end.getFullYear();
  const startLabel =
    sameYear && start.getMonth() === end.getMonth()
      ? start.getDate()
      : formatDayLabel(start, withYear && !sameYear);
  return `${startLabel} – ${formatDayLabel(end, withYear)}`;
};
