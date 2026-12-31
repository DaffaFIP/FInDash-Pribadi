// Penyimpanan foto struk: storage/receipts/<uid>/<key>.
// Hanya file ini yang perlu diganti saat pindah ke Cloudflare R2.
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const ROOT = path.join(__dirname, "..", "storage", "receipts");

// uid dan key dicek ketat supaya path tidak bisa keluar dari folder pengguna.
const validUid = (uid) => typeof uid === "string" && /^[A-Za-z0-9_-]+$/.test(uid);

function receiptPath(uid, key) {
    if (!validUid(uid)) return null;
    if (typeof key !== "string" || !/^[0-9a-f-]{36}\.jpg$/.test(key)) return null;
    return path.join(ROOT, uid, key);
}

// null = penyimpanan belum tersedia (disk Vercel tidak permanen).
async function saveReceipt(uid, buffer) {
    if (process.env.VERCEL) return null;
    const key = `${randomUUID()}.jpg`;
    const file = receiptPath(uid, key);
    if (!file) throw new Error("Invalid uid");
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buffer);
    return key;
}

async function readReceipt(uid, key) {
    const file = receiptPath(uid, key);
    if (!file) return null;
    try {
        return await fs.readFile(file);
    } catch (err) {
        if (err.code === "ENOENT") return null;
        throw err;
    }
}

async function deleteReceipt(uid, key) {
    const file = receiptPath(uid, key);
    if (file) await fs.rm(file, { force: true });
}

async function deleteAllReceipts(uid) {
    // Di Vercel tidak ada foto tersimpan (lihat saveReceipt).
    if (process.env.VERCEL || !validUid(uid)) return;
    await fs.rm(path.join(ROOT, uid), { recursive: true, force: true });
}

module.exports = { saveReceipt, readReceipt, deleteReceipt, deleteAllReceipts };
