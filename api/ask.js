const { verifyFirebaseUser, callGemini } = require("./_lib.js");
const { readStored, effectiveConfig, modelList, fillTemplate } = require("./_config.js");
const { capCategories } = require("./scan-receipt.js");
const { takeGuestQuota, QUOTA_MESSAGE } = require("./_guest.js");

const dateProperties = {
    start_date: { type: "string", description: "Tanggal awal YYYY-MM-DD, inklusif" },
    end_date: { type: "string", description: "Tanggal akhir YYYY-MM-DD, inklusif" },
};
const TOOLS = [
    { type: "function", function: { name: "get_summary", description: "Ringkasan pemasukan dan pengeluaran", parameters: { type: "object", properties: { ...dateProperties, group_by: { type: "string", enum: ["category", "month", "type"] } }, required: ["group_by"] } } },
    { type: "function", function: { name: "list_transactions", description: "Cari daftar transaksi", parameters: { type: "object", properties: { ...dateProperties, type: { type: "string", enum: ["expense", "income"] }, category: { type: "string" }, search: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 50 }, sort: { type: "string", enum: ["date", "amount"] } } } } },
    { type: "function", function: { name: "get_category_budgets", description: "Limit dan pengeluaran kategori per bulan", parameters: { type: "object", properties: { month: { type: "string", description: "Bulan YYYY-MM" } }, required: ["month"] } } },
];

function mergeObjects(target, source) {
    for (const [key, value] of Object.entries(source)) {
        if (value && typeof value === "object" && !Array.isArray(value)) {
            target[key] = mergeObjects(target[key] && typeof target[key] === "object" ? target[key] : {}, value);
        } else target[key] = value;
    }
    return target;
}

function streamResponse(reader, decoder, sendEvent) {
    return new Promise((resolve, reject) => {
        let buffer = "";
        let fullContent = "";
        let fullReasoning = "";
        const calls = [];
        const result = () => ({ content: fullContent, reasoning: fullReasoning, calls: calls.filter(Boolean) });

        const pump = async () => {
            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split("\n");
                    buffer = lines.pop();

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed || !trimmed.startsWith("data: ")) continue;
                        const payload = trimmed.slice(6);                        if (payload === "[DONE]") {
                            resolve(result());
                            return;
                        }
                        try {
                            const parsed = JSON.parse(payload);
                            const delta = parsed.choices?.[0]?.delta || {};
                            for (const part of delta.tool_calls || []) {
                                const { index: rawIndex, function: fn, ...rest } = part;
                                // Gemini's OpenAI-compat stream omits `index` and sends each call
                                // whole (with an id): treat an id-bearing part as a new call, else
                                // continue the last one.
                                const index = Number.isInteger(rawIndex)
                                    ? rawIndex
                                    : (part.id || !calls.length ? calls.length : calls.length - 1);
                                if (index < 0) continue;
                                const call = calls[index] ||= { function: { arguments: "" } };
                                mergeObjects(call, rest);
                                if (fn) {
                                    const { arguments: args, ...other } = fn;
                                    mergeObjects(call.function, other);
                                    if (typeof args === "string") call.function.arguments += args;
                                }
                            }
                            if (delta.reasoning || delta.reasoning_content) {
                                const t = delta.reasoning || delta.reasoning_content;
                                fullReasoning += t;
                                sendEvent({ type: "reasoning", text: t });
                            }
                            if (delta.content) {
                                fullContent += delta.content;
                                sendEvent({ type: "content", text: delta.content });
                            }
                        } catch { /* skip */ }
                    }
                }

                if (fullContent || fullReasoning || calls.length) resolve(result());
                else reject(new Error("No content received"));
            } catch (err) {
                reject(err);
            }
        };

        pump();
    });
}

const MAX_BODY_CHARS = 400_000;

// Prompt sistem dirakit dari template config; pesan system dari browser dibuang.
// Nilai context tidak dipercaya.
function buildMessages(messages, context, template) {
    const { today, categories, dataRange, expenseCount, incomeCount, monthIncome, monthExpense } = context || {};
    const number = (value) => (Number.isFinite(value) ? value : 0);
    const content = fillTemplate(template, {
        tanggal: typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today)
            ? today
            : new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), // WIB
        kategori: capCategories(categories).join(", ") || "belum ada",
        rentang_data: (typeof dataRange === "string" && dataRange.slice(0, 40)) || "belum ada",
        jumlah_pengeluaran: number(expenseCount),
        jumlah_pemasukan: number(incomeCount),
        pemasukan_bulan_ini: number(monthIncome),
        pengeluaran_bulan_ini: number(monthExpense),
    });
    return [{ role: "system", content }, ...messages.filter((message) => message.role !== "system")];
}

async function handler(req, res) {
    // Same-origin only (frontend & API di domain Vercel yang sama) — tidak ada CORS wildcard.
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    try {
        const uid = await verifyFirebaseUser(req);
        if (!uid) return res.status(401).json({ error: "Unauthorized" });

        const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
        const { messages } = body;

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({ error: "Messages required" });
        }
        if (messages.some((message) => !message || !["system", "user", "assistant", "tool"].includes(message.role))) {
            return res.status(400).json({ error: "Invalid message role" });
        }
        if (JSON.stringify(messages).length > MAX_BODY_CHARS) {
            return res.status(413).json({ error: "Payload too large" });
        }

        const config = effectiveConfig(await readStored());
        const prompted = buildMessages(messages, body.context, config.chatPrompt);
        if (prompted.length === 1) return res.status(400).json({ error: "Messages required" });
        if (!(await takeGuestQuota(uid))) return res.status(429).json({ error: QUOTA_MESSAGE });

        // SSE headers — set early, before provider attempts
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");

        let streamEnded = false;

        const sendEvent = (data) => {
            if (!streamEnded) res.write(`data: ${JSON.stringify(data)}\n\n`);
        };

        const finishStream = (content, reasoning, provider, model, fallbackError) => {
            if (streamEnded) return;
            sendEvent({
                type: "done",
                content: content || reasoning || "Sorry, no answer available.",
                reasoning: reasoning || null,
                provider: provider || null,
                model: model || null,
                fallbackError: fallbackError || null,
            });
            streamEnded = true;
            res.end();
        };

        const { response, model } = await callGemini({ messages: prompted, tools: TOOLS, stream: true }, modelList(config));

        sendEvent({ type: "provider", name: "gemini", model });

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const result = await streamResponse(reader, decoder, sendEvent);

        if (result.calls.length) {
            sendEvent({ type: "tool_calls", calls: result.calls, model });
            streamEnded = true;
            res.end();
        } else {
            finishStream(result.content, result.reasoning, "gemini", model, null);
        }

    } catch (err) {
        console.error("ask-ai error:", err.message, err.stack);
        try {
            res.write(`data: ${JSON.stringify({ type: "done", content: "Asisten AI gagal merespons. Coba lagi.", reasoning: null, provider: null, model: null, fallbackError: null })}\n\n`);
            res.end();
        } catch { /* ignore */ }
    }
};

handler.buildMessages = buildMessages;
module.exports = handler;
