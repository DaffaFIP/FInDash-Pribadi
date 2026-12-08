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

// Verifikasi Firebase ID token lewat Identity Toolkit REST API (tanpa
// firebase-admin). Lookup token gratis dan tidak memakai kuota Firestore.
async function verifyFirebaseUser(req) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return null;

    const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
    if (!apiKey) throw new Error("FIREBASE_API_KEY not configured");

    const r = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: token }),
        }
    );
    if (!r.ok) return null;
    const data = await r.json();
    return data.users?.[0]?.localId || null;
}

const MAX_BODY_CHARS = 400_000;

module.exports = async function handler(req, res) {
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

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

        // Primary model first, then fallbacks (GEMINI_FALLBACK_MODELS, comma-separated).
        const models = [
            process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
            ...(process.env.GEMINI_FALLBACK_MODELS || "gemini-2.5-flash,gemini-2.5-flash-lite").split(","),
        ].map((m) => m.trim()).filter((m, i, all) => m && all.indexOf(m) === i);

        // Transient errors (overloaded / rate limited): retry the next model.
        const RETRYABLE = new Set([429, 500, 502, 503, 504]);
        let response = null;
        let model = models[0];
        let lastError = "";
        for (const candidate of models) {
            model = candidate;
            response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ model, messages, tools: TOOLS, stream: true }),
            });
            if (response.ok) break;
            const errorText = await response.text();
            lastError = `Gemini API error (${response.status}, ${model}): ${errorText.replace(/\s+/g, " ").slice(0, 200)}`;
            console.error("ask-ai:", lastError);
            if (!RETRYABLE.has(response.status)) break;
        }

        if (!response.ok) throw new Error(lastError);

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
            res.write(`data: ${JSON.stringify({ type: "done", content: err.message || "AI Error", reasoning: null, provider: null, model: null, fallbackError: null })}\n\n`);
            res.end();
        } catch { /* ignore */ }
    }
};
