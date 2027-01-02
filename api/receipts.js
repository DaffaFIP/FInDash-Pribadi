const { verifyFirebaseUser } = require("./_lib.js");
const { saveReceipt, readReceipt, deleteReceipt, deleteAllReceipts } = require("./_storage.js");
const { takeGuestQuota } = require("./_guest.js");

const MAX_IMAGE_CHARS = 4_000_000;

async function handler(req, res) {
    if (!["POST", "GET", "DELETE"].includes(req.method)) {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const uid = await verifyFirebaseUser(req);
        if (!uid) return res.status(401).json({ error: "Unauthorized" });

        if (req.method === "POST") {
            const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
            const { image } = body;
            if (!image || typeof image !== "string") return res.status(400).json({ error: "Gambar wajib diisi" });
            if (image.length > MAX_IMAGE_CHARS) return res.status(413).json({ error: "Gambar terlalu besar" });
            const buffer = Buffer.from(image, "base64");
            // Hanya JPEG (diawali FF D8 FF).
            if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
                return res.status(400).json({ error: "Gambar harus JPEG" });
            }
            // Akun demo dipakai bersama, jadi unggahannya dibatasi per hari.
            if (!(await takeGuestQuota(uid, undefined, undefined, "appConfig/guestUploadQuota"))) {
                return res.status(429).json({ error: "Jatah unggah foto demo hari ini sudah habis. Coba lagi besok." });
            }
            const key = await saveReceipt(uid, buffer);
            if (!key) return res.status(501).json({ error: "Penyimpanan foto belum tersedia" });
            return res.status(200).json({ key });
        }

        const key = req.query?.key;
        if (req.method === "DELETE") {
            if (req.query?.all === "1") await deleteAllReceipts(uid);
            else await deleteReceipt(uid, key);
            return res.status(204).end();
        }
        const file = await readReceipt(uid, key);
        if (!file) return res.status(404).json({ error: "Foto tidak ditemukan" });
        res.setHeader("Content-Type", "image/jpeg");
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        return res.status(200).end(file);
    } catch (err) {
        console.error("receipts error:", err.message);
        return res.status(500).json({ error: "Gagal memproses foto struk" });
    }
}

module.exports = handler;
