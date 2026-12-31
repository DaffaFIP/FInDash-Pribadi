// Config AI untuk super user. GET membaca, PUT menyimpan seluruh config.
const { getFirebaseUser } = require("./_lib.js");
const { getDb, readStored, writeStored, effectiveConfig } = require("./_config.js");
const { RECEIPT_CONTRACT } = require("./scan-receipt.js");
const { GUEST_UID } = require("./_guest.js");

const MAX_PROMPT_CHARS = 8000;
const MAX_FALLBACKS = 5;
const FIELDS = ["model", "fallbackModels", "chatPrompt", "receiptPrompt"];

const text = (value) => (typeof value === "string" ? value.trim() : "");

// Dokumen bisa diedit manual di Console: field bertipe salah dianggap kosong.
function clean(stored) {
    const list = Array.isArray(stored.fallbackModels) ? stored.fallbackModels : [];
    return {
        model: text(stored.model),
        fallbackModels: list.map(text).filter(Boolean),
        chatPrompt: text(stored.chatPrompt),
        receiptPrompt: text(stored.receiptPrompt),
    };
}

// models = null bila daftar Google tidak bisa diambil: hanya model yang sudah
// tersimpan (atau kosong) yang diterima, prompt tetap bisa diubah.
function validate(body, models, stored) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Isi permintaan tidak valid." };
    const { model = "", fallbackModels = [], chatPrompt = "", receiptPrompt = "" } = body;

    if ([model, chatPrompt, receiptPrompt].some((value) => typeof value !== "string")
        || !Array.isArray(fallbackModels) || fallbackModels.some((value) => typeof value !== "string")) {
        return { error: "Tipe data tidak valid." };
    }
    const value = clean({ model, fallbackModels, chatPrompt, receiptPrompt });

    if (value.fallbackModels.length > MAX_FALLBACKS) return { error: `Model cadangan maksimal ${MAX_FALLBACKS}.` };
    if (value.chatPrompt.length > MAX_PROMPT_CHARS || value.receiptPrompt.length > MAX_PROMPT_CHARS) {
        return { error: `Prompt maksimal ${MAX_PROMPT_CHARS} karakter.` };
    }

    const current = clean(stored);
    const allowedMain = models || [current.model];
    const allowedFallbacks = models || current.fallbackModels;
    const unknown = [
        ...(value.model && !allowedMain.includes(value.model) ? [value.model] : []),
        ...value.fallbackModels.filter((name) => !allowedFallbacks.includes(name)),
    ];
    if (unknown.length) {
        return {
            error: models
                ? `Model tidak tersedia: ${unknown.join(", ").slice(0, 200)}`
                : "Daftar model Google tidak bisa diambil, model belum bisa diubah.",
        };
    }
    return { value };
}

async function listModels() {
    try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/models", {
            headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}` },
            // Cukup longgar untuk jaringan lambat; hanya dipakai halaman admin.
            signal: AbortSignal.timeout(20000),
        });
        if (!response.ok) return null;
        const { data } = await response.json();
        const names = data
            .map((item) => item.id.replace(/^models\//, ""))
            .filter((name) => /^gemini-/.test(name) && !/embedding|tts|live|image|audio|banana|omni|transcribe|robotics|computer-use|decision/.test(name));
        return names.length ? names : null;
    } catch {
        return null;
    }
}

// readStored mengembalikan {} saat gagal. Di sini gagal baca harus dibedakan,
// agar config yang ada tidak tampil kosong lalu tertimpa.
async function readStrict(db) {
    let ok = false;
    const stored = await readStored({
        doc: (path) => ({
            get: async () => {
                const snapshot = await db.doc(path).get();
                ok = true;
                return snapshot;
            },
        }),
    });
    return ok ? stored : null;
}

function reply(res, stored, models) {
    const stamp = (value) => (typeof value === "string" ? value : null);
    return res.status(200).json({
        stored: clean(stored),
        defaults: effectiveConfig({}),
        models,
        updatedAt: stamp(stored.updatedAt),
        updatedBy: stamp(stored.updatedBy),
        contract: RECEIPT_CONTRACT,
    });
}

async function handler(req, res) {
    if (req.method !== "GET" && req.method !== "PUT") return res.status(405).json({ error: "Method not allowed" });

    try {
        const user = await getFirebaseUser(req);
        if (!user) return res.status(401).json({ error: "Unauthorized" });
        const { isSuperuser } = await import("../src/utils/superuser.js");
        if (user.uid === GUEST_UID || !isSuperuser(user)) return res.status(403).json({ error: "Forbidden" });

        const db = getDb();
        if (!db) return res.status(503).json({ error: "Isi FIREBASE_SERVICE_ACCOUNT di env server." });
        const stored = await readStrict(db);
        if (!stored) return res.status(503).json({ error: "Gagal membaca config. Coba lagi." });

        if (req.method === "GET") return reply(res, stored, await listModels());

        let body = req.body;
        try {
            if (typeof body === "string") body = JSON.parse(body);
        } catch {
            body = null;
        }
        // Simpan mengganti seluruh dokumen, jadi body yang tidak lengkap ditolak.
        if (!body || !FIELDS.every((field) => Object.hasOwn(body, field))) {
            return res.status(400).json({ error: "Isi permintaan tidak lengkap." });
        }
        const models = await listModels();
        const { value, error } = validate(body, models, stored);
        if (error) return res.status(400).json({ error });

        // [] tersimpan berarti "tanpa cadangan"; kosong harus jatuh ke env/bawaan.
        const { fallbackModels, ...rest } = value;
        let saved;
        await writeStored(fallbackModels.length ? value : rest, user.email, {
            doc: (path) => ({ set: (data) => db.doc(path).set((saved = data)) }),
        });
        return reply(res, saved, models);
    } catch (error) {
        console.error("admin-config:", error.message);
        return res.status(500).json({ error: "Terjadi kesalahan di server." });
    }
}

handler.validate = validate;
module.exports = handler;
