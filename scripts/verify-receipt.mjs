import assert from "node:assert/strict";
import { parseAmount, cleanItems, itemsTotal, itemsToText, textToItems } from "../src/utils/items.js";

assert.equal(parseAmount("75.000,00"), 75000);
assert.equal(parseAmount("Rp 12.000"), 12000);
assert.equal(parseAmount(452000.4), 452000);
assert.equal(parseAmount(-5), 0);
assert.equal(parseAmount("abc"), 0);

const items = cleanItems([{ name: " Sabun ", qty: "2", price: "12.000" }, { name: "" }, { name: "Beras 5kg", price: 75000 }]);
assert.deepEqual(items, [{ name: "Sabun", qty: 2, price: 12000 }, { name: "Beras 5kg", qty: 1, price: 75000 }]);
assert.equal(itemsTotal(items), 99000);
assert.deepEqual(cleanItems(undefined), []);
assert.equal(itemsToText(items), "Sabun x 2 @ 12000\nBeras 5kg x 1 @ 75000");
assert.deepEqual(textToItems(itemsToText(items)), items);
assert.deepEqual(textToItems("Telur"), [{ name: "Telur", qty: 1, price: 0 }]);
assert.deepEqual(textToItems(undefined), []);
// Format Indonesia dan Inggris
for (const [input, expected] of [
  ["75,000.00", 75000], ["12,000", 12000], ["12.000", 12000], ["1,250,000", 1250000], ["1.250.000,50", 1250001],
  ["12.000,-", 12000], ["12,5", 13], ["Rp -5.000", 0], ["-Rp 5.000", 0], ["-5000", 0],
]) assert.equal(parseAmount(input), expected, input);

// Jumlah: akhiran/awalan dan desimal
for (const [qty, expected] of [
  ["2x", 2], ["2 pcs", 2], ["x2", 2], ["0,5", 0.5], ["0.352", 0.352], [1.5, 1.5], ["-2", 1], ["abc", 1], ["", 1],
]) assert.equal(cleanItems([{ name: "A", qty }])[0].qty, expected, String(qty));

const decimal = [{ name: "Daging", qty: 0.352, price: 120000 }];
assert.deepEqual(textToItems(itemsToText(decimal)), decimal);
assert.equal(itemsTotal(decimal), 42240);

// Sel Excel yang diedit tangan
const sabun = [{ name: "Sabun", qty: 2, price: 12000 }];
assert.deepEqual(textToItems("Sabun x 2x @ 12,000"), sabun);
assert.deepEqual(textToItems("Sabun x 2 @ Rp 12.000"), sabun);
assert.deepEqual(textToItems("Sabun x 2 pcs @ 12000"), sabun);
assert.deepEqual(textToItems("Sabun x2 @ 12000"), sabun);
const tricky = ["Kabel x 2m", "Papan 2 x 3", "Kopi @ Toko", "Item x 2 @ 5", "Baut x 3 x"]
  .map((name) => ({ name, qty: 1, price: 100 }));
assert.deepEqual(textToItems(itemsToText(tricky)), tricky);

// Harga tanpa nama tetap disimpan
assert.deepEqual(cleanItems([{ name: " ", price: 5000 }, { name: "", price: 0 }]),
  [{ name: "Tanpa nama", qty: 1, price: 5000 }]);
assert.deepEqual(textToItems("@ 5000"), [{ name: "Tanpa nama", qty: 1, price: 5000 }]);

// Maksimal 100 baris
const many = Array.from({ length: 101 }, (_, i) => ({ name: `B${i}`, price: 1 }));
assert.equal(cleanItems(many).length, 100);
assert.equal(cleanItems(many)[99].name, "B99");

// Klien foto struk: batas waktu dan hapus semua
const { scanReceipt, fetchReceiptUrl, removeAllReceipts } = await import("../src/utils/receipts.js");
const user = { getIdToken: async () => "t" };
const timeout = new DOMException("The operation timed out.", "TimeoutError");
let call;
globalThis.fetch = async (url, options) => { call = { url, ...options }; throw timeout; };
await assert.rejects(scanReceipt(user, "x", []), { message: "Koneksi terlalu lama. Coba lagi." });
assert.ok(call.signal instanceof AbortSignal);
globalThis.fetch = async () => ({ ok: true, json: async () => { throw timeout; } });
await assert.rejects(scanReceipt(user, "x", []), { message: "Koneksi terlalu lama. Coba lagi." });
globalThis.fetch = async () => { throw timeout; };
await assert.rejects(fetchReceiptUrl(user, "k"), { message: "Koneksi terlalu lama. Coba lagi." });
assert.equal(await removeAllReceipts(user), false);
globalThis.fetch = async (url, options) => { call = { url, ...options }; return { ok: true }; };
assert.equal(await removeAllReceipts(user), true);
assert.equal(call.url, "/api/receipts?all=1");
assert.equal(call.method, "DELETE");
assert.ok(call.signal instanceof AbortSignal);
globalThis.fetch = async () => ({ ok: false });
assert.equal(await removeAllReceipts(user), false);
assert.equal(await removeAllReceipts(null), false);
// Satuan bukan jumlah, spasi ribuan, singkatan
assert.equal(cleanItems([{ name: "Gula", qty: "500 gr" }])[0].qty, 1);
assert.equal(cleanItems([{ name: "Gula", qty: "500g" }])[0].qty, 1);
assert.equal(parseAmount("5 000"), 5000);
assert.equal(parseAmount("Rp 1 250 000"), 1250000);
assert.equal(parseAmount("1,5 jt"), 0);

// Hasil scan tidak menimpa isian tangan
const { mergeScan } = await import("../src/utils/scanMerge.js");
const blank = { title: "", amount: "", category: "", date: "2027-01-01", items: [] };
const scanned = { title: "Indomaret", amount: "25000", category: "Makan", date: "2026-12-30", items: sabun };
const auto = { date: "2027-01-01" };
assert.deepEqual(mergeScan(blank, scanned, auto), { values: scanned, kept: [] });
const typed = { ...blank, title: "Jajan", amount: "30000" };
assert.deepEqual(mergeScan(typed, scanned, auto),
  { values: { ...scanned, title: "Jajan", amount: "30000" }, kept: ["title", "amount"] });
// Isian yang sama atau kolom yang tidak terbaca bukan perbedaan
assert.deepEqual(mergeScan({ ...blank, amount: "25000", category: "Transport" }, { ...scanned, category: "" }, auto),
  { values: { ...scanned, category: "Transport" }, kept: [] });
// Ganti foto: isian dari scan sebelumnya boleh diganti
const second = { title: "Alfamart", amount: "9000", category: "", date: "2027-01-01", items: [] };
assert.deepEqual(mergeScan(scanned, second, scanned), { values: second, kept: [] });
// Pembatalan diteruskan ke fetch
globalThis.fetch = async (url, options) => { call = options; options.signal.throwIfAborted(); };
const stopped = new AbortController();
stopped.abort();
await assert.rejects(scanReceipt(user, "x", [], stopped.signal), { name: "AbortError" });
assert.ok(call.signal.aborted);
console.log("verify-receipt OK");
