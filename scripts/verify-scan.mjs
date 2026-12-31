import assert from "node:assert";
import { rm } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { normalizeScan } = require("../api/scan-receipt.js");

const out = await normalizeScan(
  { title: "Belanja Bulanan", total: "452.000", date: "2026-12-31", category: "kebutuhan rumah",
    items: [{ name: "Sabun", qty: 2, price: "12.000" }] },
  ["Kebutuhan Rumah"],
);
assert.deepEqual(out, { title: "Belanja Bulanan", amount: 452000, date: "2026-12-31",
  category: "Kebutuhan Rumah", items: [{ name: "Sabun", qty: 2, price: 12000 }] });
assert.equal((await normalizeScan({ total: 1000, category: "Lain", date: "31/12" }, ["Makan"])).category, "");
assert.equal((await normalizeScan({ total: 1000, date: "31/12" }, [])).date, "");
assert.equal((await normalizeScan({ total: 1000, date: "2026-02-30" }, [])).date, "");
assert.equal((await normalizeScan({ total: 1000 }, [])).title, "Belanja");
assert.equal(await normalizeScan({ total: 0, items: [] }, []), null); // bukan struk
assert.equal(await normalizeScan(null, []), null);

// Batas panjang judul dan daftar kategori
assert.equal((await normalizeScan({ total: 1000, title: "a".repeat(500) }, [])).title.length, 100);
const { capCategories } = require("../api/scan-receipt.js");
const capped = capCategories([1, null, "", "x".repeat(80), ...Array.from({ length: 60 }, (_, i) => `K${i}`)]);
assert.equal(capped.length, 50);
assert.equal(capped[0], "x".repeat(50));
assert.ok(capped.every((name) => typeof name === "string"));
assert.deepEqual(capCategories("Makan"), []);
const long = "Panjang ".repeat(10).trim();
assert.equal((await normalizeScan({ total: 1, category: long.slice(0, 50) }, [long])).category, long);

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
