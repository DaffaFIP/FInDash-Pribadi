// Cek penyimpanan R2 tanpa jaringan: node scripts/verify-storage.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
delete process.env.VERCEL;
delete process.env.FIRESTORE_EMULATOR_HOST;
Object.assign(process.env, {
  CLOUDFLARE_ACCOUNT_ID: "acc", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: "bkt",
});

const objects = new Map();
globalThis.fetch = async (request) => {
  const url = new URL(request.url);
  assert.equal(url.host, "acc.r2.cloudflarestorage.com");
  assert.match(request.headers.get("authorization"), /^AWS4-HMAC-SHA256 /);
  const key = url.pathname.replace(/^\/bkt\/?/, "");
  if (url.searchParams.has("list-type")) {
    const found = [...objects.keys()].filter((k) => k.startsWith(url.searchParams.get("prefix")));
    return new Response(`<R>${found.map((k) => `<Contents><Key>${k}</Key></Contents>`).join("")}<IsTruncated>false</IsTruncated></R>`);
  }
  if (request.method === "PUT") objects.set(key, Buffer.from(await request.arrayBuffer()));
  if (request.method === "DELETE") objects.delete(key);
  if (request.method === "GET") return objects.has(key) ? new Response(objects.get(key)) : new Response("", { status: 404 });
  return new Response(null, { status: request.method === "DELETE" ? 204 : 200 });
};

const { saveReceipt, readReceipt, deleteReceipt, deleteAllReceipts } = require("../api/_storage.js");
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 1]);

process.env.VERCEL = "1"; // R2 juga dipakai di produksi
const key = await saveReceipt("u1", jpeg);
assert.deepEqual([...objects.keys()], [`receipts/u1/${key}`]);
assert.deepEqual(await readReceipt("u1", key), jpeg);
assert.equal(await readReceipt("u2", key), null);
assert.equal(await readReceipt("u1", "../rahasia"), null);
await deleteReceipt("u1", key);
assert.equal(objects.size, 0);

await saveReceipt("u1", jpeg);
await saveReceipt("u1", jpeg);
await saveReceipt("u10", jpeg);
await deleteAllReceipts("u1");
assert.equal(objects.size, 1); // milik u10 tidak ikut terhapus

delete process.env.R2_BUCKET; // tanpa R2 di Vercel: belum tersedia
assert.equal(await saveReceipt("u1", jpeg), null);
console.log("verify-storage OK");
