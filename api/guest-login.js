// Login Test User: tanpa password, mengembalikan custom token untuk akun guest bersama.
const { getAuth } = require("firebase-admin/auth");
const { getDb } = require("./_config.js");
const { GUEST_UID, ensureGuestUser, seedIfEmpty } = require("./_guest.js");

const refused = () => ({ status: 503, body: { error: "Login Test User tidak tersedia." } });

const normalize = (value) => (value || "").trim().toLowerCase();

async function guestLogin({ env, auth, db, now }) {
    const email = normalize(env.test_email);
    // Akun guest terbuka untuk siapa saja, jadi tidak boleh sama dengan email admin.
    if (!email || email === normalize(env.admin_email) || !db) return refused();
    try {
        if (!(await ensureGuestUser(auth, email))) return refused();
        await seedIfEmpty(db, now);
        return { status: 200, body: { token: await auth.createCustomToken(GUEST_UID) } };
    } catch (error) {
        console.error("guest-login error:", error.message);
        return refused();
    }
}

async function handler(req, res) {
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    // Sama seperti Firestore di _config.js: di Vercel selalu Google asli.
    if (process.env.VERCEL) delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
    const db = getDb();
    const { status, body } = await guestLogin({
        env: process.env, db, auth: db ? getAuth() : null, now: new Date(),
    });
    return res.status(status).json(body);
}

module.exports = handler;
module.exports.guestLogin = guestLogin;
