const MAX_ITEMS = 100;
// Nama [x qty[x|pcs]] [@ harga]
const LINE = /^(.*?)(?:(?:^|\s+)x\s*(\d+(?:[.,]\d+)?(?:\s*(?:x|pcs|pc|buah|bh)\b)?))?(?:\s*@\s*((?:rp\.?\s*)?[\d.,-]*))?$/i;

// "75.000,00" dan "75,000.00" sama-sama 75000. Satu jenis pemisah yang berulang
// atau diikuti tepat 3 angka = ribuan; selain itu desimal.
function toNumber(digits) {
  const text = digits.replace(/[.,]+$/, "");
  const separators = text.match(/[.,]/g);
  if (!separators) return Number(text);
  const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
  const mixed = new Set(separators).size > 1;
  const thousands = !mixed && (separators.length > 1 || text.length - last - 1 === 3);
  if (thousands) return Number(text.replace(/[.,]/g, ""));
  return Number(`${text.slice(0, last).replace(/[.,]/g, "")}.${text.slice(last + 1)}`);
}

/** Rupiah bulat >= 0; menerima format Indonesia maupun Inggris. */
export function parseAmount(value) {
  let number = value;
  if (typeof value === "string") {
    // "5 000" = 5000; singkatan seperti "1,5 jt" tidak ditebak (0).
    const text = value.replace(/(\d)\s+(?=\d{3}(?!\d))/g, "$1");
    const match = /\d\s*(jt|juta|rb|ribu|k)\b/i.test(text) ? null : text.match(/\d[\d.,]*/);
    // Tanda minus sebelum angka (mis. "Rp -5.000") = negatif.
    const negative = match && text.slice(0, match.index).includes("-");
    number = match && !negative ? toNumber(match[0]) : 0;
  }
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
}

function parseQty(value) {
  // "2", "2x", "x2", "2 pcs", "0,5"
  const text = String(value ?? "").trim().replace(/^x\s*/i, "").replace(/\s*(x|pcs|pc|buah|bh)\.?$/i, "");
  const qty = Number(text.replace(",", "."));
  return Number.isFinite(qty) && qty > 0 ? qty : 1;
}

export function cleanItems(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => ({
      name: String(item?.name ?? "").replace(/\s+/g, " ").trim(),
      qty: parseQty(item?.qty),
      price: parseAmount(item?.price),
    }))
    .filter((item) => item.name || item.price)
    .map((item) => ({ ...item, name: item.name || "Tanpa nama" }))
    .slice(0, MAX_ITEMS);
}

export function itemsTotal(items) {
  return Math.round(cleanItems(items).reduce((sum, item) => sum + item.qty * item.price, 0));
}

export function itemsToText(items) {
  return cleanItems(items)
    .map((item) => `${item.name} x ${item.qty} @ ${item.price}`)
    .join("\n");
}

export function textToItems(text) {
  return cleanItems(
    String(text ?? "")
      .split("\n")
      .map((line) => {
        const [, name, qty, price] = line.trim().match(LINE) ?? [];
        return { name, qty, price };
      }),
  );
}
