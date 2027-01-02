// Aturan akun Test User bersama. Awalan "_" membuat Vercel tidak menjadikannya endpoint.
const { getDb } = require("./_config.js");

const GUEST_UID = "findash-guest";
const DAILY_LIMIT = 20;
const QUOTA_MESSAGE = "Jatah AI demo hari ini sudah habis. Coba lagi besok.";
const QUOTA_TIMEOUT_MS = 3000;

const WIB_OFFSET_MS = 7 * 3600000;

const todayWIB = (now) => new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);

// false = email sudah dipakai akun lain.
async function ensureGuestUser(auth, email) {
    const exists = () => auth.getUser(GUEST_UID).then(() => true, (error) => {
        if (error.code === "auth/user-not-found") return false;
        throw error;
    });
    if (await exists()) return true;
    try {
        await auth.createUser({ uid: GUEST_UID, email, displayName: "Test User" });
    } catch (error) {
        if (error.code === "auth/uid-already-exists") return true;
        // Permintaan bersamaan bisa terlihat sebagai bentrok email, jadi cek ulang uid-nya.
        if (error.code === "auth/email-already-exists") return exists();
        throw error;
    }
    return true;
}

const CATEGORIES = [
    ["Belanja Bulanan", "#15803D", "cart-shopping"],
    ["Makan", "#D97706", "utensils"],
    ["Transport", "#2563EB", "car"],
];

const EXPENSES = [
    ["Belanja bulanan", 450000, "Belanja Bulanan"],
    ["Sarapan bubur ayam", 18000, "Makan"],
    ["Isi bensin", 50000, "Transport"],
    ["Makan siang", 35000, "Makan"],
    ["Sabun dan sampo", 62000, "Belanja Bulanan"],
    ["Ojek online", 24000, "Transport"],
];

// true = data contoh diisi. ID tetap, jadi dua pengisian bersamaan hanya menimpa.
async function seedIfEmpty(db, now) {
    const found = await Promise.all(["expense", "income", "mastercategory"].map(
        (name) => db.collection(name).where("uid", "==", GUEST_UID).limit(1).get()
    ));
    if (found.some((snapshot) => !snapshot.empty)) return false;

    // Tanggal disebar dari awal bulan WIB berjalan sampai `now`.
    const start = Date.parse(`${todayWIB(now).slice(0, 7)}-01T00:00:00+07:00`);
    const dateAt = (fraction) => new Date(start + Math.floor((now.getTime() - start) * fraction));

    const batch = db.batch();
    CATEGORIES.forEach(([name, color, icon], i) => {
        batch.set(db.doc(`mastercategory/guest-cat-${i + 1}`),
            { name, color, icon, limit: 2000000, uid: GUEST_UID });
    });
    EXPENSES.forEach(([title, amount, category], i) => {
        batch.set(db.doc(`expense/guest-exp-${i + 1}`), {
            title, amount, category, Date: dateAt((i + 1) / EXPENSES.length),
            items: [], receiptKey: "", uid: GUEST_UID,
        });
    });
    batch.set(db.doc("income/guest-inc-1"),
        { title: "Gaji bulanan", amount: 6000000, Date: dateAt(0), uid: GUEST_UID });
    await batch.commit();
    return true;
}

// false = permintaan AI ditolak. Gagal mencatat juga false, supaya jatah tidak bisa dilewati.
async function takeGuestQuota(uid, db = getDb(), now = new Date(), docPath = "appConfig/guestQuota") {
    if (uid !== GUEST_UID) return true;
    if (!db) return false;
    let timer;
    try {
        const ref = db.doc(docPath);
        const date = todayWIB(now);
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("timeout")), QUOTA_TIMEOUT_MS);
        });
        return await Promise.race([timeout, db.runTransaction(async (tx) => {
            const stored = (await tx.get(ref)).data();
            const count = stored?.date === date ? stored.count : 0;
            if (count >= DAILY_LIMIT) return false;
            tx.set(ref, { date, count: count + 1 });
            return true;
        })]);
    } catch (error) {
        console.error("guest: gagal mencatat jatah:", error.message);
        return false;
    } finally {
        clearTimeout(timer);
    }
}

module.exports = { GUEST_UID, DAILY_LIMIT, QUOTA_MESSAGE, todayWIB, ensureGuestUser, seedIfEmpty, takeGuestQuota };
