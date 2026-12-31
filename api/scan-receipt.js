const { verifyFirebaseUser, callGemini } = require("./_lib.js");

const MAX_IMAGE_CHARS = 4_000_000;
const UNREADABLE = "Struk tidak terbaca. Coba foto ulang.";

function buildPrompt(categories) {
    return [
        "Baca foto struk belanja Indonesia ini. Jawab hanya dengan satu objek JSON berkunci:",
        '- "title": nama toko atau ringkasan singkat belanja',
        '- "total": jumlah yang benar-benar dibayar',
        '- "date": tanggal struk format YYYY-MM-DD, atau "" bila tidak terlihat',
        `- "category": salah satu dari ${JSON.stringify(categories)}, atau "" bila tidak ada yang cocok`,
        '- "items": array {"name", "qty", "price"} dengan "price" = harga satuan',
        '"total" dan "price" wajib integer JSON polos dalam rupiah, tanpa pemisah ribuan dan tanpa teks mata uang (contoh: 12000, bukan "12.000", "12,000", atau "Rp 12000").',
        'Jika gambar bukan struk atau tidak terbaca, jawab dengan "total": 0 dan "items": [].',
    ].join("\n");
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

// Rapikan jawaban AI. null = bukan struk.
async function normalizeScan(raw, categories) {
    if (!raw || typeof raw !== "object") return null;
    const { parseAmount, cleanItems, itemsTotal } = await import("../src/utils/items.js");

    const items = cleanItems(raw.items);
    const amount = parseAmount(raw.total) || itemsTotal(items);
    if (!amount) return null;

    const category = String(raw.category ?? "").trim().toLowerCase();
    return {
        title: String(raw.title ?? "").trim().slice(0, 100) || "Belanja",
        amount,
        date: validDate(raw.date),
        // AI hanya melihat 50 huruf pertama; kembalikan nama kategori yang utuh.
        category: (category && categories.find((name) => name.slice(0, 50).trim().toLowerCase() === category)) || "",
        items,
    };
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

        const { response } = await callGemini({
            messages: [{
                role: "user",
                content: [
                    { type: "text", text: buildPrompt(capCategories(categories)) },
                    { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}` } },
                ],
            }],
            response_format: { type: "json_object" },
        });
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
module.exports = handler;
