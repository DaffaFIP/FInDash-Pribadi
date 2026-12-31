const { verifyFirebaseUser, callGemini } = require("./_lib.js");
const { readStored, effectiveConfig, modelList, fillTemplate } = require("./_config.js");
const { takeGuestQuota, QUOTA_MESSAGE } = require("./_guest.js");

const MAX_IMAGE_CHARS = 4_000_000;
const UNREADABLE = "Struk tidak terbaca. Coba foto ulang.";

// Ditempel setelah prompt dari config, supaya prompt yang diedit tidak merusak parsing.
// Bentuknya harus sama dengan yang dibaca normalizeScan (dijaga verify-config.mjs).
const RECEIPT_CONTRACT = [
    'Format wajib (mengalahkan instruksi di atas): jawab hanya satu objek JSON {"source", "orders"}.',
    '"source": "receipt" (struk toko) atau "online" (screenshot pesanan online).',
    '"orders": array, satu objek per pesanan (struk toko = tepat satu), berkunci "title", "total", "date" (YYYY-MM-DD atau ""), "category" (salah satu dari {{kategori}} atau ""), "items" (array {"name", "qty", "price"}, "price" = harga satuan), "skip" (true bila dibatalkan atau belum dibayar, selain itu false).',
    '"total" dan "price" integer rupiah tanpa pemisah ribuan.',
    'Bila bukan struk atau pesanan, atau tidak terbaca: "orders": [].',
].join("\n");

function buildPrompt(categories, template) {
    return fillTemplate(`${template}\n\n${RECEIPT_CONTRACT}`, { kategori: JSON.stringify(categories) });
}

// Batasi daftar kategori yang dikirim ke AI.
function capCategories(list) {
    if (!Array.isArray(list)) return [];
    return list
        .filter((name) => typeof name === "string" && name)
        .slice(0, 50)
        .map((name) => name.slice(0, 50));
}

function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : "";
}

// Rapikan jawaban AI. null = tidak ada pesanan yang terbaca.
async function normalizeScan(raw, categories) {
    if (!Array.isArray(raw?.orders)) return null;
    const { parseAmount, cleanItems, itemsTotal } = await import("../src/utils/items.js");
    const source = raw.source === "online" ? "online" : "receipt";

    const orders = raw.orders.map((order) => {
        const items = cleanItems(order?.items);
        const amount = parseAmount(order?.total) || itemsTotal(items);
        if (!amount) return null;

        const category = String(order?.category ?? "").trim().toLowerCase();
        return {
            title: String(order?.title ?? "").trim().slice(0, 100) || "Belanja",
            amount,
            // Screenshot toko online tidak memuat tanggal beli.
            date: source === "online" ? "" : validDate(order?.date),
            // AI hanya melihat 50 huruf pertama; kembalikan nama kategori yang utuh.
            category: (category && categories.find((name) => name.slice(0, 50).trim().toLowerCase() === category)) || "",
            items,
            skip: order?.skip === true,
        };
    }).filter(Boolean).slice(0, 20);

    return orders.length ? { source, orders } : null;
}

async function handler(req, res) {
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    try {
        const uid = await verifyFirebaseUser(req);
        if (!uid) return res.status(401).json({ error: "Unauthorized" });

        const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
        const { image } = body;
        if (!image || typeof image !== "string") return res.status(400).json({ error: "Gambar wajib diisi" });
        if (image.length > MAX_IMAGE_CHARS) return res.status(413).json({ error: "Gambar terlalu besar" });
        const categories = Array.isArray(body.categories)
            ? body.categories.filter((name) => typeof name === "string" && name)
            : [];

        const config = effectiveConfig(await readStored());
        if (!(await takeGuestQuota(uid))) return res.status(429).json({ error: QUOTA_MESSAGE });
        const { response } = await callGemini({
            messages: [{
                role: "user",
                content: [
                    { type: "text", text: buildPrompt(capCategories(categories), config.receiptPrompt) },
                    { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}` } },
                ],
            }],
            response_format: { type: "json_object" },
        }, modelList(config));
        const data = await response.json();

        let raw = null;
        try {
            raw = JSON.parse(data.choices?.[0]?.message?.content);
        } catch { /* bukan JSON: dianggap tidak terbaca */ }

        const result = await normalizeScan(raw, categories);
        if (!result) return res.status(422).json({ error: UNREADABLE });
        return res.status(200).json(result);
    } catch (err) {
        console.error("scan-receipt error:", err.message);
        return res.status(502).json({ error: "Gagal memindai struk. Coba lagi." });
    }
}

handler.normalizeScan = normalizeScan;
handler.capCategories = capCategories;
handler.buildPrompt = buildPrompt;
handler.RECEIPT_CONTRACT = RECEIPT_CONTRACT;
module.exports = handler;
