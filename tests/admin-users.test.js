import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import process from "node:process";

process.env.admin_email = "bos@x.test";
const require = createRequire(import.meta.url);
const handler = require("../api/admin-users.js");
const { listAccounts, setKnown } = handler;

const account = (uid, extra = {}) => ({
  uid,
  email: `${uid}@x.test`,
  displayName: uid.toUpperCase(),
  emailVerified: true,
  metadata: { lastSignInTime: "Thu, 31 Dec 2026 10:00:00 GMT" },
  ...extra,
});

const signedIn = (day) => ({
  metadata: { lastSignInTime: `${day} Dec 2026 10:00:00 GMT` },
});

// auth palsu: tiap elemen `pages` adalah satu halaman listUsers.
function fakeAuth(...pages) {
  const users = pages.flat();
  const writes = [];
  return {
    writes,
    listUsers: async (max, pageToken) => {
      const index = Number(pageToken || 0);
      return {
        users: pages[index] || [],
        pageToken: index + 1 < pages.length ? String(index + 1) : undefined,
      };
    },
    getUser: async (uid) => {
      const found = users.find((user) => user.uid === uid);
      if (!found) throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
      return found;
    },
    setCustomUserClaims: async (uid, claims) => {
      writes.push([uid, claims]);
      users.find((user) => user.uid === uid).customClaims = claims;
    },
  };
}

test("listAccounts membaca semua halaman", async () => {
  const result = await listAccounts(fakeAuth([account("a")], [account("b", { customClaims: { known: true } })]));
  assert.deepEqual(result.map((user) => user.uid).sort(), ["a", "b"]);
  assert.deepEqual(result.find((user) => user.uid === "b"), {
    uid: "b",
    email: "b@x.test",
    name: "B",
    lastSignIn: "Thu, 31 Dec 2026 10:00:00 GMT",
    known: true,
  });
});

test("listAccounts menyaring akun", async () => {
  const result = await listAccounts(fakeAuth([
    account("findash-guest"),
    account("admin", { email: "Bos@x.test" }),
    account("belum", { metadata: {} }),
    account("biasa"),
  ]));
  assert.deepEqual(result.map((user) => user.uid), ["biasa"]);
});

test("listAccounts mengurutkan login terbaru dulu", async () => {
  const result = await listAccounts(fakeAuth(
    [account("lama", signedIn("Tue, 01")), account("baru", signedIn("Thu, 31"))],
    [account("tengah", signedIn("Tue, 15"))],
  ));
  assert.deepEqual(result.map((user) => user.uid), ["baru", "tengah", "lama"]);
});

test("setKnown mempertahankan claim lain", async () => {
  const auth = fakeAuth([account("a", { customClaims: { a: 1 } })]);
  assert.deepEqual(await setKnown(auth, "a", true), { status: 200, body: { uid: "a", known: true } });
  assert.deepEqual(auth.writes.at(-1), ["a", { a: 1, known: true }]);
  assert.deepEqual(await setKnown(auth, "a", false), { status: 200, body: { uid: "a", known: false } });
  assert.deepEqual(auth.writes.at(-1), ["a", { a: 1 }]);
});

test("setKnown menolak input salah", async () => {
  const auth = fakeAuth([account("a")]);
  assert.equal((await setKnown(auth, "", true)).status, 400);
  assert.equal((await setKnown(auth, "a", "ya")).status, 400);
  assert.deepEqual(auth.writes, []);
});

test("setKnown menolak uid lebih dari 128 karakter", async () => {
  const uid = "a".repeat(129);
  const auth = fakeAuth([account(uid)]);
  assert.deepEqual(await setKnown(auth, uid, true), await setKnown(auth, "", true));
  assert.deepEqual(auth.writes, []);
});

test("setKnown menolak Test User dan admin", async () => {
  const auth = fakeAuth([account("findash-guest"), account("admin", { email: "bos@x.test" })]);
  assert.equal((await setKnown(auth, "findash-guest", true)).status, 400);
  assert.equal((await setKnown(auth, "admin", true)).status, 400);
  assert.deepEqual(auth.writes, []);
});

test("setKnown akun tidak ada", async () => {
  const auth = fakeAuth([]);
  const result = await setKnown(auth, "hilang", true);
  assert.equal(result.status, 404);
  assert.equal(result.body.error, "Akun tidak ditemukan.");
  assert.deepEqual(auth.writes, []);
});

// Gerbang HTTP: fetch (lookup token di api/_lib.js) dan env dipalsukan, lalu dikembalikan.
async function callHandler({ method = "GET", token, user }) {
  const realFetch = globalThis.fetch;
  const keys = ["FIREBASE_API_KEY", "FIREBASE_SERVICE_ACCOUNT", "FIRESTORE_EMULATOR_HOST"];
  const realEnv = keys.map((key) => [key, process.env[key]]);
  globalThis.fetch = async () => Response.json({ users: [user] });
  process.env.FIREBASE_API_KEY = "kunci-palsu";
  // Tanpa kredensial: kalaupun gerbang jebol, tidak ada koneksi ke Google.
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  delete process.env.FIRESTORE_EMULATOR_HOST;
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  try {
    await handler({ method, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
    return res.code;
  } finally {
    globalThis.fetch = realFetch;
    for (const [key, value] of realEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

const admin = { localId: "admin", email: "bos@x.test", emailVerified: true };

test("handler menolak method selain GET dan PUT", async () => {
  assert.equal(await callHandler({ method: "DELETE", token: "t", user: admin }), 405);
});

test("handler menolak tanpa token", async () => {
  assert.equal(await callHandler({ user: admin }), 401);
});

test("handler menolak user biasa", async () => {
  const user = { localId: "biasa", email: "biasa@x.test", emailVerified: true };
  assert.equal(await callHandler({ token: "t", user }), 403);
});

test("handler menolak email admin yang belum terverifikasi", async () => {
  assert.equal(await callHandler({ token: "t", user: { ...admin, emailVerified: false } }), 403);
});

test("handler menolak Test User walau emailnya admin", async () => {
  assert.equal(await callHandler({ token: "t", user: { ...admin, localId: "findash-guest" } }), 403);
});
