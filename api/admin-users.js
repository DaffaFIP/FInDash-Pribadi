// Daftar akun untuk super user. GET membaca, PUT {uid, known} menulis claim "known".
const { getAuth } = require("firebase-admin/auth");
const { getFirebaseUser } = require("./_lib.js");
const { getDb } = require("./_config.js");
const { GUEST_UID } = require("./_guest.js");

const loadSuperuser = () => import("../src/utils/superuser.js");
const lastLogin = (user) => Date.parse(user.metadata.lastSignInTime);

async function listAccounts(auth) {
    const { isSuperuser } = await loadSuperuser();
    const users = [];
    let pageToken;
    do {
        const page = await auth.listUsers(1000, pageToken);
        users.push(...page.users);
        pageToken = page.pageToken;
    } while (pageToken);

    return users
        .filter((user) => user.uid !== GUEST_UID && !isSuperuser(user) && user.metadata.lastSignInTime)
        .sort((a, b) => lastLogin(b) - lastLogin(a))
        .map((user) => ({
            uid: user.uid,
            email: user.email || "",
            name: user.displayName || "",
            lastSignIn: user.metadata.lastSignInTime,
            known: user.customClaims?.known === true,
        }));
}

async function setKnown(auth, uid, known) {
    const invalid = { status: 400, body: { error: "Isi permintaan tidak valid." } };
    if (typeof uid !== "string" || !uid || uid.length > 128 || typeof known !== "boolean" || uid === GUEST_UID) return invalid;

    const { isSuperuser } = await loadSuperuser();
    try {
        const user = await auth.getUser(uid);
        if (isSuperuser(user)) return invalid;
        // setCustomUserClaims mengganti semua claim, jadi yang lama disalin dulu.
        const claims = { ...user.customClaims };
        if (known) claims.known = true;
        else delete claims.known;
        await auth.setCustomUserClaims(uid, claims);
        return { status: 200, body: { uid, known } };
    } catch (error) {
        if (error.code === "auth/user-not-found") return { status: 404, body: { error: "Akun tidak ditemukan." } };
        throw error;
    }
}

async function handler(req, res) {
    if (req.method !== "GET" && req.method !== "PUT") return res.status(405).json({ error: "Method not allowed" });

    try {
        const user = await getFirebaseUser(req);
        if (!user) return res.status(401).json({ error: "Unauthorized" });
        const { isSuperuser } = await loadSuperuser();
        if (user.uid === GUEST_UID || !isSuperuser(user)) return res.status(403).json({ error: "Forbidden" });

        // Sama seperti Firestore di _config.js: di Vercel selalu Google asli.
        if (process.env.VERCEL) delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
        // getDb() juga menginisialisasi app yang dipakai getAuth().
        if (!getDb()) return res.status(503).json({ error: "Isi FIREBASE_SERVICE_ACCOUNT di env server." });
        const auth = getAuth();

        if (req.method === "GET") return res.status(200).json({ users: await listAccounts(auth) });

        let body = req.body;
        try {
            if (typeof body === "string") body = JSON.parse(body);
        } catch {
            body = null;
        }
        const result = await setKnown(auth, body?.uid, body?.known);
        return res.status(result.status).json(result.body);
    } catch (error) {
        console.error("admin-users:", error.message);
        return res.status(500).json({ error: "Terjadi kesalahan di server." });
    }
}

handler.listAccounts = listAccounts;
handler.setKnown = setKnown;
module.exports = handler;
