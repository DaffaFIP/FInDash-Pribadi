import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { GUEST_UID, DAILY_LIMIT, QUOTA_MESSAGE, todayWIB, ensureGuestUser, seedIfEmpty, takeGuestQuota } = require("../api/_guest.js");
const handler = require("../api/guest-login.js");
const { guestLogin } = handler;

// Firestore di memori, hanya bagian yang dipakai api/_guest.js
function fakeDb() {
  const store = new Map();
  const doc = (path) => ({
    path,
    get: async () => ({ exists: store.has(path), data: () => store.get(path) }),
  });
  const set = (ref, data) => store.set(ref.path, data);
  const docs = (name) => [...store].filter(([path]) => path.startsWith(`${name}/`)).map(([, data]) => data);
  return {
    docs,
    doc,
    size: () => store.size,
    collection: (name) => ({
      where: (field, op, value) => ({
        limit: () => ({ get: async () => ({ empty: !docs(name).some((d) => d[field] === value) }) }),
      }),
    }),
    batch() {
      const writes = [];
      return {
        set: (ref, data) => writes.push([ref, data]),
        commit: async () => writes.forEach(([ref, data]) => set(ref, data)),
      };
    },
    runTransaction: (fn) => fn({ get: (ref) => ref.get(), set }),
  };
}

const authError = (code) => Object.assign(new Error(code), { code });

function fakeAuth() {
  const users = new Map();
  return {
    users,
    async getUser(uid) {
      if (!users.has(uid)) throw authError("auth/user-not-found");
      return users.get(uid);
    },
    async createUser(user) {
      if (users.has(user.uid)) throw authError("auth/uid-already-exists");
      if ([...users.values()].some((u) => u.email === user.email)) throw authError("auth/email-already-exists");
      users.set(user.uid, user);
      return user;
    },
    createCustomToken: async (uid) => `token-${uid}`,
  };
}

const env = { test_email: "test@example.com" };
const now = new Date("2026-12-31T17:30:00Z"); // 1 Januari 2027 00.30 WIB
let db = fakeDb();
let auth = fakeAuth();

assert.equal(GUEST_UID, "findash-guest");
assert.equal(todayWIB(now), "2027-01-01");

const ok = await guestLogin({ env, auth, db, now });
assert.deepEqual(ok, { status: 200, body: { token: "token-findash-guest" } });
assert.equal(auth.users.get("findash-guest").email, "test@example.com");
assert.equal(auth.users.get("findash-guest").password, undefined);
assert.equal(db.docs("expense").length >= 5, true);
assert.equal(db.docs("income").length, 1);
for (const t of [...db.docs("expense"), ...db.docs("income")]) {
  assert.equal(t.uid, "findash-guest");
  assert.equal(todayWIB(t.Date), "2027-01-01");
  assert.ok(t.Date <= now);
}
const categories = db.docs("mastercategory");
assert.equal(categories.length, 3);
for (const e of db.docs("expense")) assert.ok(categories.some((c) => c.name === e.category));

// login kedua (dan bersamaan) tidak menambah data
const before = db.size();
await Promise.all([guestLogin({ env, auth, db, now }), guestLogin({ env, auth, db, now })]);
assert.equal(db.size(), before);
assert.equal(await seedIfEmpty(db, now), false);

// dua pengunjung pertama bersamaan: keduanya masuk, data tidak ganda
db = fakeDb();
auth = fakeAuth();
const both = await Promise.all([guestLogin({ env, auth, db, now }), guestLogin({ env, auth, db, now })]);
assert.deepEqual(both.map((r) => r.status), [200, 200]);
assert.equal(db.size(), before);

// Auth bisa melaporkan bentrok email, bukan uid, bila akun guest baru saja dibuat permintaan lain
let looked = 0;
const raced = {
  getUser: async () => {
    if (looked++ === 0) throw authError("auth/user-not-found");
    return { uid: GUEST_UID };
  },
  createUser: async () => { throw authError("auth/email-already-exists"); },
};
assert.equal(await ensureGuestUser(raced, env.test_email), true);

// penolakan: semuanya 503 dengan pesan yang sama
const authWhereEmailTaken = fakeAuth();
authWhereEmailTaken.users.set("lain", { uid: "lain", email: "test@example.com" });
const refused = { status: 503, body: { error: "Login Test User tidak tersedia." } };
assert.deepEqual(await guestLogin({ env: {}, auth, db, now }), refused);
assert.deepEqual(await guestLogin({ env: { ...env, admin_email: "TEST@example.com" }, auth, db, now }), refused);
assert.deepEqual(await guestLogin({ env, auth, db: null, now }), refused);
assert.deepEqual(await guestLogin({ env, auth: authWhereEmailTaken, db, now }), refused);

// error tak terduga: pesan yang sama, detail hanya di log server
const logged = [];
const realError = console.error;
console.error = (...args) => logged.push(args.join(" "));
const broken = { getUser: async () => { throw new Error("rahasia"); } };
assert.deepEqual(await guestLogin({ env, auth: broken, db, now }), refused);
console.error = realError;
assert.ok(logged.some((line) => line.includes("rahasia")));

// selain POST ditolak
const res = {
  status(code) { this.code = code; return this; },
  json(body) { this.body = body; return this; },
};
await handler({ method: "GET" }, res);
assert.equal(res.code, 405);

// jatah AI harian akun guest
const dbThatThrows = {
  doc: (path) => ({ path }),
  runTransaction: async () => { throw new Error("mati"); },
};
const q = fakeDb();
for (let i = 0; i < 20; i++) assert.equal(await takeGuestQuota("findash-guest", q, now), true);
assert.equal(await takeGuestQuota("findash-guest", q, now), false);
assert.equal(DAILY_LIMIT, 20);
assert.equal(QUOTA_MESSAGE, "Jatah AI demo hari ini sudah habis. Coba lagi besok.");
assert.deepEqual((await q.doc("appConfig/guestQuota").get()).data(), { date: "2027-01-01", count: 20 });
assert.equal(await takeGuestQuota("findash-guest", q, new Date("2027-01-01T17:00:00Z")), true); // hari WIB baru
assert.equal(await takeGuestQuota("orang-lain", null, now), true);
assert.equal(await takeGuestQuota("orang-lain", dbThatThrows, now), true);
assert.equal(await takeGuestQuota("findash-guest", null, now), false);
console.error = () => {};
assert.equal(await takeGuestQuota("findash-guest", dbThatThrows, now), false);
// Firestore menggantung: ditolak, bukan menunggu sampai fungsi mati
const hanging = { ...dbThatThrows, runTransaction: () => new Promise(() => {}) };
assert.equal(await takeGuestQuota("findash-guest", hanging, now), false);
console.error = realError;

// handler dengan token guest (fetch dan Firestore dipalsukan)
for (const name of ["VERCEL", "FIREBASE_SERVICE_ACCOUNT", "FIRESTORE_EMULATOR_HOST"]) delete process.env[name];
process.env.FIREBASE_API_KEY = "test-key";
process.env.GEMINI_API_KEY = "test-key";

const config = require("../api/_config.js");
const realGetDb = config.getDb;
const realFetch = globalThis.fetch;
let quotaReads = 0;
let quota = fakeDb();
config.getDb = () => ({
  doc: (path) => quota.doc(path),
  runTransaction: (fn) => { quotaReads++; return quota.runTransaction(fn); },
});
for (const file of ["_guest", "scan-receipt", "ask", "receipts"]) delete require.cache[require.resolve(`../api/${file}.js`)];
const scan = require("../api/scan-receipt.js");
const ask = require("../api/ask.js");
const receipts = require("../api/receipts.js");
config.getDb = realGetDb;

let geminiCalls = 0;
globalThis.fetch = async (url) => {
  if (url.includes("accounts:lookup")) return new Response(JSON.stringify({ users: [{ localId: GUEST_UID }] }));
  geminiCalls++;
  return new Response("{}", { status: 500 });
};
const run = async (fn, body) => {
  const out = { code: 200, headers: {}, output: "" };
  out.status = (code) => ((out.code = code), out);
  out.json = (data) => ((out.body = data), out);
  out.setHeader = (name, value) => { out.headers[name] = value; };
  out.write = (chunk) => (out.output += chunk);
  out.end = () => out;
  await fn({ method: "POST", body, headers: { authorization: "Bearer t" } }, out);
  return out;
};
const hello = [{ role: "user", content: "halo" }];
try {
  console.error = () => {};
  // guest boleh menyimpan foto, dengan jatah unggah harian sendiri.
  // VERCEL tanpa env R2 = 501, jadi tes tidak menulis file apa pun.
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString("base64");
  const r2Vars = ["CLOUDFLARE_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"];
  for (const name of r2Vars) delete process.env[name];
  process.env.VERCEL = "1";
  assert.equal((await run(receipts, { image: jpeg })).code, 501);
  assert.equal((await quota.doc("appConfig/guestUploadQuota").get()).data().count, 1);
  await quota.runTransaction((tx) => tx.set(quota.doc("appConfig/guestUploadQuota"), { date: todayWIB(new Date()), count: 20 }));
  const denied = await run(receipts, { image: jpeg });
  assert.equal(denied.code, 429);
  assert.deepEqual(denied.body, { error: "Jatah unggah foto demo hari ini sudah habis. Coba lagi besok." });
  delete process.env.VERCEL;
  quota = fakeDb();
  quotaReads = 0;

  // ditolak validasi = jatah tidak dibaca
  assert.equal((await run(scan, {})).code, 400);
  assert.equal((await run(scan, { image: "A".repeat(4_000_001) })).code, 413);
  assert.equal((await run(ask, { messages: [] })).code, 400);
  assert.equal((await run(ask, { messages: [{ role: "system", content: "x" }] })).code, 400);
  assert.equal(quotaReads, 0);

  // jatah habis: 429, Gemini tidak dipanggil, tanpa header SSE
  const full = () => ({ date: todayWIB(new Date()), count: 20 });
  await quota.runTransaction((tx) => tx.set(quota.doc("appConfig/guestQuota"), full()));
  for (const [fn, body] of [[scan, { image: "AAAA" }], [ask, { messages: hello }]]) {
    const denied = await run(fn, body);
    assert.equal(denied.code, 429);
    assert.deepEqual(denied.body, { error: QUOTA_MESSAGE });
    assert.deepEqual(denied.headers, {});
  }
  assert.equal(geminiCalls, 0);

  // masih ada jatah: sampai ke Gemini dan terhitung
  quota = fakeDb();
  await run(scan, { image: "AAAA" });
  await run(ask, { messages: hello });
  assert.ok(geminiCalls > 0);
  assert.equal((await quota.doc("appConfig/guestQuota").get()).data().count, 2);
} finally {
  globalThis.fetch = realFetch;
  console.error = realError;
}

// akun guest tidak pernah jadi admin, walau emailnya sama dengan admin_email dan terverifikasi
process.env.admin_email = "test@example.com";
globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: GUEST_UID, email: "test@example.com", emailVerified: true }] }));
try {
  console.error = () => {};
  delete require.cache[require.resolve("../api/admin-config.js")];
  const admin = require("../api/admin-config.js");
  for (const method of ["GET", "PUT"]) {
    const out = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
    await admin({ method, body: {}, headers: { authorization: "Bearer t" } }, out);
    assert.equal(out.code, 403);
    assert.deepEqual(out.body, { error: "Forbidden" });
  }
} finally {
  delete process.env.admin_email;
  globalThis.fetch = realFetch;
  console.error = realError;
}

// gagal Gemini: klien hanya menerima pesan tetap, detail hanya di log server
const askLog = [];
globalThis.fetch = async (url) => {
  if (url.includes("accounts:lookup")) return new Response(JSON.stringify({ users: [{ localId: "orang-lain" }] }));
  throw new Error("GEMINI_API_KEY rahasia");
};
try {
  console.error = (...args) => askLog.push(args.join(" "));
  const failed = await run(ask, { messages: hello });
  const events = failed.output.trim().split("\n\n").map((line) => JSON.parse(line.slice("data: ".length)));
  assert.deepEqual(events, [{ type: "done", content: "Asisten AI gagal merespons. Coba lagi.", reasoning: null, provider: null, model: null, fallbackError: null }]);
  assert.ok(askLog.some((line) => line.includes("rahasia")));
} finally {
  globalThis.fetch = realFetch;
  console.error = realError;
}

// sisi klien
const client = await import("../src/utils/guest.js");
assert.equal(client.GUEST_UID, GUEST_UID);
assert.equal(client.isGuest({ uid: "findash-guest" }), true);
assert.equal(client.isGuest({ uid: "x" }), false);
assert.equal(client.isGuest(null), false);

// Runtime Vercel tidak bisa require() paket ESM, jadi fungsi harus termuat tanpa fitur itu.
execFileSync(process.execPath, ["--no-experimental-require-module", "-e", "require('./api/guest-login.js')"],
  { cwd: new URL("..", import.meta.url), stdio: "pipe" });

console.log("verify-guest: OK");
