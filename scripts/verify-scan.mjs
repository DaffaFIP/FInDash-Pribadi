import assert from "node:assert";
import { rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { toDraftOrders } from "../src/utils/orders.js";

const require = createRequire(import.meta.url);
const { normalizeScan } = require("../api/scan-receipt.js");

const scan = (raw, categories = []) => normalizeScan(raw, categories);
// Satu pesanan saja
const one = async (order, categories) => (await scan({ orders: [order] }, categories)).orders[0];

const out = await scan(
  { source: "receipt", orders: [{ title: "Belanja Bulanan", total: "452.000", date: "2026-12-31",
    category: "kebutuhan rumah", items: [{ name: "Sabun", qty: 2, price: "12.000" }] }] },
  ["Kebutuhan Rumah"],
);
assert.deepEqual(out, { source: "receipt", orders: [{ title: "Belanja Bulanan", amount: 452000,
  date: "2026-12-31", category: "Kebutuhan Rumah", items: [{ name: "Sabun", qty: 2, price: 12000 }], skip: false }] });
assert.equal((await one({ total: 1000, category: "Lain" }, ["Makan"])).category, "");
assert.equal((await one({ total: 1000, date: "31/12" })).date, "");
assert.equal((await one({ total: 1000, date: "2026-02-30" })).date, "");
assert.equal((await one({ total: 1000 })).title, "Belanja");
assert.equal((await scan({ orders: [{ total: 1000 }] })).source, "receipt");
assert.equal((await one({ items: [{ name: "Teh", qty: 2, price: 5000 }] })).amount, 10000);
assert.equal(await scan({ orders: [{ total: 0, items: [] }, null] }), null); // bukan struk
assert.equal(await scan({ orders: [] }), null);
assert.equal(await scan({ orders: "x" }), null);
assert.equal(await scan(null), null);

// Screenshot toko online: tiga pesanan, nominal = Total Pesanan, tanggal selalu kosong
const online = await scan({ source: "online", orders: [
  { title: "Kopi", total: 143003, date: "2027-04-29", items: [{ name: "Kopi Bubuk", qty: 1, price: 222000 }] },
  { title: "Ransum", total: 51000, items: [{ name: "Ransum", qty: 1, price: 60000 }] },
  { title: "Smart Plug", total: 157200, skip: true, items: [{ name: "Smart Plug", qty: 1, price: 185000 }] },
] }, []);
assert.equal(online.source, "online");
assert.deepEqual(online.orders.map((o) => [o.title, o.amount, o.date, o.skip]), [
  ["Kopi", 143003, "", false], ["Ransum", 51000, "", false], ["Smart Plug", 157200, "", true],
]);
assert.equal(online.orders[0].items[0].price, 222000);

// Maksimal 20 pesanan, dihitung setelah yang tanpa nominal dibuang
const many = await scan({ orders: [{ total: 0 }, ...Array.from({ length: 25 }, (_, i) => ({ total: i + 1 }))] });
assert.equal(many.orders.length, 20);
assert.equal(many.orders[0].amount, 1);

// Draf untuk dicek pengguna
const existing = [{ title: "KOPI", amount: 143003 }, { title: "Ransum", amount: 60000 }];
const drafts = toDraftOrders(online.orders, "2026-12-31", existing);
assert.deepEqual(drafts.map((d) => [d.checked, d.duplicate, d.date]), [
  [true, true, "2026-12-31"], [true, false, "2026-12-31"], [false, false, "2026-12-31"],
]);
assert.deepEqual(Object.keys(drafts[0]),
  ["id", "checked", "duplicate", "title", "amount", "date", "category", "items"]);
assert.equal(new Set(drafts.map((d) => d.id)).size, 3);
assert.deepEqual(drafts.map((d) => d.id), toDraftOrders(online.orders, "2026-01-01", []).map((d) => d.id));
assert.equal(toDraftOrders([{ ...online.orders[0], date: "2026-12-01" }], "2026-12-31", [])[0].date, "2026-12-01");

// Judul beda, barang dan nominal sama = mungkin sudah dicatat
const order = { title: "Ransum Coklat", amount: 51000, items: [{ name: "Ransum C2BN" }] };
const dup = (saved) => toDraftOrders([order], "2026-12-31", [saved])[0].duplicate;
assert.equal(dup({ title: "Lain", amount: 51000, items: [{ name: "ransum c2bn" }] }), true);
assert.equal(dup({ title: "Ransum", amount: 51000 }), true);
assert.equal(dup({ title: "Lain", amount: 51000 }), false);
assert.equal(dup({ title: "Ransum Coklat", amount: 50000 }), false);

// Batas panjang judul dan daftar kategori
assert.equal((await one({ total: 1000, title: "a".repeat(500) })).title.length, 100);
const { capCategories } = require("../api/scan-receipt.js");
const capped = capCategories([1, null, "", "x".repeat(80), ...Array.from({ length: 60 }, (_, i) => `K${i}`)]);
assert.equal(capped.length, 50);
assert.equal(capped[0], "x".repeat(50));
assert.ok(capped.every((name) => typeof name === "string"));
assert.deepEqual(capCategories("Makan"), []);
const long = "Panjang ".repeat(10).trim();
assert.equal((await one({ total: 1, category: long.slice(0, 50) }, [long])).category, long);

// Penyimpanan foto struk
const { saveReceipt, readReceipt, deleteReceipt, deleteAllReceipts } = require("../api/_storage.js");
delete process.env.VERCEL;
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
try {
  const key = await saveReceipt("test-uid", jpeg);
  assert.match(key, /^[0-9a-f-]{36}\.jpg$/);
  assert.deepEqual(await readReceipt("test-uid", key), jpeg);
  assert.equal(await readReceipt("uid-lain", key), null);
  assert.equal(await readReceipt("test-uid", "../../.env"), null);
  assert.equal(await readReceipt("test-uid", `../test-uid/${key}`), null);
  assert.equal(await readReceipt("test-uid", [key]), null);
  assert.equal(await readReceipt("../receipts/test-uid", key), null);
  assert.equal(await readReceipt(undefined, key), null);
  await assert.rejects(saveReceipt("../x", jpeg));
  await deleteReceipt("uid-lain", key);
  await deleteReceipt("test-uid", "../../.env");
  assert.deepEqual(await readReceipt("test-uid", key), jpeg);
  await deleteReceipt("test-uid", key);
  assert.equal(await readReceipt("test-uid", key), null);
  // Hapus semua: hanya folder milik uid itu
  const mine = [await saveReceipt("test-uid", jpeg), await saveReceipt("test-uid", jpeg)];
  const other = await saveReceipt("test-uid-2", jpeg);
  for (const uid of ["..", "", ".", "../receipts", "test-uid/..", undefined, ["test-uid"]]) {
    await deleteAllReceipts(uid);
  }
  assert.deepEqual(await readReceipt("test-uid", mine[0]), jpeg);
  assert.deepEqual(await readReceipt("test-uid-2", other), jpeg);
  await deleteAllReceipts("test-uid");
  for (const name of mine) assert.equal(await readReceipt("test-uid", name), null);
  assert.deepEqual(await readReceipt("test-uid-2", other), jpeg);
  await deleteAllReceipts("test-uid"); // folder sudah tidak ada

  process.env.VERCEL = "1";
  assert.equal(await saveReceipt("test-uid", jpeg), null);
  await deleteAllReceipts("test-uid");
  delete process.env.VERCEL;

  // Endpoint /api/receipts (verifikasi token dipalsukan)
  const handler = require("../api/receipts.js");
  process.env.FIREBASE_API_KEY = "test";
  globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: "test-uid" }] }));
  const call = async (method, { body, query, token = "t" } = {}) => {
    const res = { headers: {}, statusCode: 200 };
    res.status = (code) => ((res.statusCode = code), res);
    res.json = (data) => ((res.body = data), res);
    res.setHeader = (k, v) => (res.headers[k] = v);
    res.end = (data) => ((res.body = data), res);
    await handler({ method, body, query, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
    return res;
  };
  const image = jpeg.toString("base64");
  assert.equal((await call("POST", { body: { image }, token: "" })).statusCode, 401);
  assert.equal((await call("POST", { body: {} })).statusCode, 400);
  assert.equal((await call("POST", { body: { image: "A".repeat(4_000_001) } })).statusCode, 413);
  assert.equal((await call("POST", { body: { image: Buffer.from("<svg>").toString("base64") } })).statusCode, 400);
  const saved = await call("POST", { body: { image } });
  assert.equal(saved.statusCode, 200);
  const query = { key: saved.body.key };
  const got = await call("GET", { query });
  assert.equal(got.headers["Content-Type"], "image/jpeg");
  assert.deepEqual(got.body, jpeg);
  assert.equal((await call("DELETE", { query })).statusCode, 204);
  assert.equal((await call("GET", { query })).statusCode, 404);
  assert.equal((await call("PUT")).statusCode, 405);
  const again = await call("POST", { body: { image } });
  assert.equal((await call("DELETE", { query: { all: "1" }, token: "" })).statusCode, 401);
  assert.equal((await call("DELETE", { query: { all: "1" } })).statusCode, 204);
  assert.equal((await call("GET", { query: { key: again.body.key } })).statusCode, 404);
  process.env.VERCEL = "1";
  assert.equal((await call("POST", { body: { image } })).statusCode, 501);
  delete process.env.VERCEL;
} finally {
  for (const uid of ["test-uid", "test-uid-2"]) {
    await rm(new URL(`../storage/receipts/${uid}`, import.meta.url), { recursive: true, force: true });
  }
}

console.log("verify-scan: OK");
