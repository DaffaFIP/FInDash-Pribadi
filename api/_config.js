// Config AI (model dan prompt) di Firestore appConfig/ai. Gagal baca tidak boleh
// mematikan AI: pemanggil selalu mendapat env atau bawaan di bawah.
const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getFirestore, initializeFirestore } = require("firebase-admin/firestore");

const DOC_PATH = "appConfig/ai";
const READ_TIMEOUT_MS = 3000;

const BUILTIN_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-flash-lite"];

const DEFAULT_CHAT_PROMPT = `Kamu adalah Asisten AI Keuangan pribadi untuk aplikasi FinDash. Jawab dalam Bahasa Indonesia yang jelas, ringkas, dan profesional.
Tanggal hari ini (WIB): {{tanggal}}. Kategori: {{kategori}}.
Rentang data: {{rentang_data}}.
Jumlah transaksi: {{jumlah_pengeluaran}} pengeluaran dan {{jumlah_pemasukan}} pemasukan.
Bulan ini: pemasukan Rp{{pemasukan_bulan_ini}}, pengeluaran Rp{{pengeluaran_bulan_ini}}.
Gunakan tool untuk memperoleh rincian transaksi, ringkasan, atau limit kategori yang diperlukan agar jawaban akurat.`;

const DEFAULT_RECEIPT_PROMPT = [
    "Baca gambar belanja Indonesia ini: foto struk toko, atau screenshot daftar pesanan toko online (Shopee, Tokopedia, dll.) yang bisa berisi beberapa pesanan.",
    'Jawab hanya dengan satu objek JSON: {"source": "receipt" atau "online", "orders": [...]}.',
    '"source" = "receipt" untuk struk toko, "online" untuk screenshot pesanan online.',
    '"orders" berisi satu entri per pesanan (struk toko = tepat satu entri), dengan kunci:',
    '- "title": struk: nama toko atau ringkasan singkat belanja; pesanan online: nama produk yang dipendekkan',
    '- "total": jumlah yang benar-benar dibayar (pada pesanan online: "Total Pesanan"), bukan harga daftar barang atau harga yang dicoret',
    '- "date": tanggal transaksi format YYYY-MM-DD hanya bila benar-benar tertulis, selain itu "". Batas waktu seperti "nilai produk sebelum ..." dan tanggal kedaluwarsa bukan tanggal transaksi.',
    '- "category": salah satu dari {{kategori}}, atau "" bila tidak ada yang cocok',
    '- "items": array {"name", "qty", "price"} dengan "price" = harga satuan',
    '- "skip": true bila pesanan dibatalkan atau belum dibayar, selain itu false',
    "Untuk pesanan yang terpotong di tepi gambar, catat hanya yang terlihat; jangan menebak.",
    '"total" dan "price" wajib integer JSON polos dalam rupiah, tanpa pemisah ribuan dan tanpa teks mata uang (contoh: 12000, bukan "12.000", "12,000", atau "Rp 12000").',
    'Jika gambar bukan struk atau pesanan, atau tidak terbaca, jawab dengan "orders": [].',
].join("\n");

// null = kredensial tidak ada atau rusak.
function getDb() {
    try {
        // Admin SDK membaca FIRESTORE_EMULATOR_HOST sendiri, jadi di Vercel dibuang.
        if (process.env.VERCEL) delete process.env.FIRESTORE_EMULATOR_HOST;
        const emulator = process.env.FIRESTORE_EMULATOR_HOST;
        const account = process.env.FIREBASE_SERVICE_ACCOUNT;
        if (!emulator && !account) return null;
        const app = getApps()[0] || initializeApp(
            emulator ? { projectId: "demo-findash" } : { credential: cert(JSON.parse(account)) }
        );
        // Mode REST mencari kredensial Google asli, jadi tidak bisa dipakai dengan emulator.
        if (emulator) return getFirestore(app);
        try {
            // REST: tidak perlu memuat dan menyambung gRPC di fungsi serverless.
            return initializeFirestore(app, { preferRest: true });
        } catch {
            // Firestore app ini sudah dibuat dengan opsi lain (mis. dev server memuat ulang file ini).
            return getFirestore(app);
        }
    } catch {
        // Pesan error tidak dicetak: bisa memuat potongan kredensial.
        console.error("config: FIREBASE_SERVICE_ACCOUNT tidak sah");
        return null;
    }
}

async function readStored(db = getDb()) {
    if (!db) return {};
    let timer;
    try {
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error("timeout")), READ_TIMEOUT_MS);
        });
        const snapshot = await Promise.race([db.doc(DOC_PATH).get(), timeout]);
        return snapshot.data() || {};
    } catch (error) {
        console.error("config: gagal membaca:", error.message);
        return {};
    } finally {
        clearTimeout(timer);
    }
}

async function writeStored(value, email, db = getDb()) {
    await db.doc(DOC_PATH).set({ ...value, updatedAt: new Date().toISOString(), updatedBy: email });
}

const filled = (value) => typeof value === "string" && value.trim() !== "";

// Urutan: tersimpan, env, bawaan. Field bertipe salah diabaikan.
function effectiveConfig(stored) {
    const { model, fallbackModels, chatPrompt, receiptPrompt } = stored;
    const list = Array.isArray(fallbackModels) && fallbackModels.every((m) => typeof m === "string")
        ? fallbackModels
        : process.env.GEMINI_FALLBACK_MODELS?.split(",") || BUILTIN_MODELS.slice(1);
    return {
        model: (filled(model) ? model.trim() : process.env.GEMINI_MODEL?.trim() || BUILTIN_MODELS[0]),
        fallbackModels: list.map((m) => m.trim()).filter(Boolean),
        chatPrompt: filled(chatPrompt) ? chatPrompt : DEFAULT_CHAT_PROMPT,
        receiptPrompt: filled(receiptPrompt) ? receiptPrompt : DEFAULT_RECEIPT_PROMPT,
    };
}

// Bawaan selalu jadi cadangan terakhir, jadi salah ketik model tidak mematikan AI.
function modelList({ model, fallbackModels }) {
    return [...new Set([model, ...fallbackModels, ...BUILTIN_MODELS])].filter((name) => name.trim());
}

function fillTemplate(text, vars) {
    return text.replace(/\{\{(\w+)\}\}/g, (match, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : match));
}

module.exports = {
    BUILTIN_MODELS, DEFAULT_CHAT_PROMPT, DEFAULT_RECEIPT_PROMPT,
    getDb, readStored, writeStored, effectiveConfig, modelList, fillTemplate,
};
