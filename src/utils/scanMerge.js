import { cleanItems } from "./items.js";

const text = (value) => String(value ?? "").trim();
const same = {
  title: (a, b) => text(a) === text(b),
  amount: (a, b) => Number(a) === Number(b),
  category: (a, b) => text(a) === text(b),
  date: (a, b) => a === b,
  items: (a, b) => JSON.stringify(cleanItems(a)) === JSON.stringify(cleanItems(b)),
};
const isBlank = {
  title: (value) => !text(value),
  amount: (value) => !(Number(value) > 0),
  category: (value) => !text(value),
  date: (value) => !value,
  items: (value) => cleanItems(value).length === 0,
};

/**
 * Gabungkan hasil scan dengan isian form tanpa menimpa isian tangan.
 * `auto` = nilai yang diisi aplikasi (bawaan atau scan sebelumnya), boleh diganti.
 * `kept` = kolom isian tangan yang berbeda dari hasil scan.
 */
export function mergeScan(current, scanned, auto) {
  const values = {};
  const kept = [];
  for (const field of Object.keys(same)) {
    const replaceable = isBlank[field](current[field]) || same[field](current[field], auto[field]);
    values[field] = replaceable ? scanned[field] : current[field];
    if (!replaceable && !isBlank[field](scanned[field]) && !same[field](current[field], scanned[field])) {
      kept.push(field);
    }
  }
  return { values, kept };
}
