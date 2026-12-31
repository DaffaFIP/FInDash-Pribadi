// Uji firestore.rules terhadap emulator: npm run emulators, lalu node scripts/verify-rules.mjs
import assert from "node:assert";

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const STORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const AUTH = `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1`;
const ROOT = "projects/demo-findash/databases/(default)/documents";
const DOCS = `http://${STORE_HOST}/v1/${ROOT}`;

const run = Date.now().toString(36);

async function signUp(name) {
  const res = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `${name}-${run}@findash.test`,
      password: `uji-${run}-${name}`,
      returnSecureToken: true,
    }),
  });
  assert.equal(res.status, 200, `signUp ${name}`);
  const data = await res.json();
  return { uid: data.localId, token: data.idToken };
}

async function call(user, method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(user && { Authorization: `Bearer ${user.token}` }),
    },
    body: body && JSON.stringify(body),
  });
  await res.arrayBuffer();
  return res.status;
}

const fields = (data) => ({
  fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, { stringValue: v }])),
});
const mask = (data) =>
  Object.keys(data).map((k) => `updateMask.fieldPaths=${k}`).join("&");

// create = POST, set = PATCH tanpa mask, update = PATCH dengan mask (seperti updateDoc)
const create = (user, col, id, data) =>
  call(user, "POST", `${DOCS}/${col}?documentId=${id}`, fields(data));
const get = (user, path) => call(user, "GET", `${DOCS}/${path}`);
const set = (user, path, data) => call(user, "PATCH", `${DOCS}/${path}`, fields(data));
const update = (user, path, data) =>
  call(user, "PATCH", `${DOCS}/${path}?${mask(data)}&currentDocument.exists=true`, fields(data));
const remove = (user, path) => call(user, "DELETE", `${DOCS}/${path}`);
const list = (user, col, uid) =>
  call(user, "POST", `${DOCS}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: col }],
      ...(uid && {
        where: {
          fieldFilter: { field: { fieldPath: "uid" }, op: "EQUAL", value: { stringValue: uid } },
        },
      }),
    },
  });

// writeBatch dari klien
const commit = (user, writes) => call(user, "POST", `${DOCS}:commit`, { writes });
const batchSet = (path, data) => ({ update: { name: `${ROOT}/${path}`, ...fields(data) } });
const batchUpdate = (path, data) => ({
  ...batchSet(path, data),
  updateMask: { fieldPaths: Object.keys(data) },
  currentDocument: { exists: true },
});
const batchDelete = (path) => ({ delete: `${ROOT}/${path}` });

const me = await signUp("pemilik");
const other = await signUp("lain");

for (const col of ["expense", "income", "mastercategory"]) {
  const id = `${col}-${run}`;
  const path = `${col}/${id}`;
  const check = (actual, expected, name) => assert.equal(actual, expected, `${col}: ${name}`);

  check(await create(me, col, id, { uid: me.uid, title: "a" }), 200, "createOwn");
  check(await create(me, col, `${id}-x`, { uid: other.uid }), 403, "createWithOtherUid");
  check(await create(me, col, `${id}-y`, { title: "a" }), 403, "createWithoutUid");
  check(await create(null, col, `${id}-z`, { uid: me.uid }), 403, "createAnonymous");
  check(await get(me, path), 200, "getOwn");
  check(await get(other, path), 403, "getByOther");
  check(await get(null, path), 403, "getAnonymous");
  check(await list(me, col, me.uid), 200, "queryWhereUidEqualsSelf");
  check(await list(me, col), 403, "queryWithoutUidFilter");
  check(await list(other, col, me.uid), 403, "queryOtherUid");
  check(await update(me, path, { title: "b" }), 200, "updateOwnPartial");
  check(await set(me, path, { uid: me.uid, title: "c" }), 200, "setOwnExisting");
  check(await set(me, `${col}/${id}-new`, { uid: me.uid }), 200, "setOwnNew");
  check(await update(other, path, { title: "x" }), 403, "updateByOther");
  check(await set(other, path, { uid: other.uid }), 403, "takeoverByOther");
  check(await update(me, path, { uid: other.uid }), 403, "changeUidToOther");
  check(await set(me, path, { title: "d" }), 403, "setDroppingUid");
  check(await remove(other, path), 403, "deleteByOther");

  // Impor Excel: batch berisi tambah + ubah, lalu hapus semua data.
  const bulk = Array.from({ length: 450 }, (_, i) => `${col}/${id}-b${i}`);
  check(
    await commit(me, [...bulk.slice(1).map((p) => batchSet(p, { uid: me.uid })), batchUpdate(path, { title: "e" })]),
    200,
    "batchImport",
  );
  check(
    await commit(me, [batchSet(`${col}/${id}-m`, { uid: me.uid }), batchSet(`${col}/${id}-n`, { uid: other.uid })]),
    403,
    "batchWithForeignUid",
  );
  check(await commit(other, [batchDelete(path)]), 403, "batchDeleteByOther");
  check(await commit(me, bulk.slice(1).map(batchDelete)), 200, "batchDeleteOwn");

  check(await remove(me, path), 200, "deleteOwn");
  // Hapus ulang (tab basi, antrean offline) harus berhasil.
  check(await remove(me, path), 200, "deleteMissing");
  check(await remove(null, path), 403, "deleteMissingAnonymous");
}

// appConfig hanya lewat server (Admin SDK).
for (const user of [me, other, null]) {
  assert.equal(await get(user, "appConfig/ai"), 403, "appConfig get");
  assert.equal(await set(user, "appConfig/ai", { uid: user?.uid ?? "x" }), 403, "appConfig patch");
}

console.log("verify-rules: OK");
