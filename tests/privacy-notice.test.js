import { test } from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import { needsPrivacyNotice } from "../src/utils/privacyNotice.js";

process.env.admin_email = "bos@x.test";

// user palsu; `calls` mencatat argumen getIdTokenResult.
function fakeUser(claims = {}, extra = {}) {
  const calls = [];
  return {
    uid: "u1",
    email: "u1@x.test",
    emailVerified: true,
    calls,
    getIdTokenResult: async (force) => {
      calls.push(force);
      return { claims };
    },
    ...extra,
  };
}

test("belum dikenal melihat popup", async () => {
  const user = fakeUser({});
  assert.equal(await needsPrivacyNotice(user), true);
  assert.deepEqual(user.calls, [true]);
});

test("yang dikenal tidak", async () => {
  assert.equal(await needsPrivacyNotice(fakeUser({ known: true })), false);
});

test("Test User tidak", async () => {
  assert.equal(await needsPrivacyNotice(fakeUser({}, { uid: "findash-guest" })), false);
});

test("super admin tidak", async () => {
  const user = fakeUser({}, { email: "bos@x.test", emailVerified: true });
  assert.equal(await needsPrivacyNotice(user), false);
});

test("tanpa user tidak", async () => {
  assert.equal(await needsPrivacyNotice(null), false);
});

test("gagal cek tidak", async () => {
  const user = fakeUser({}, {
    getIdTokenResult: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(await needsPrivacyNotice(user), false);
});
