function streamResponse(reader, decoder, sendEvent) {
    return new Promise((resolve, reject) => {
        let buffer = "";
        let fullContent = "";
        let fullReasoning = "";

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
                        const payload = trimmed.slice(6);
                        if (payload === "[DONE]") {
                            resolve({ content: fullContent, reasoning: fullReasoning });
                            return;
                        }
                        try {
                            const parsed = JSON.parse(payload);
                            const delta = parsed.choices?.[0]?.delta || {};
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

                if (fullContent || fullReasoning) resolve({ content: fullContent, reasoning: fullReasoning });
                else reject(new Error("No content received"));
            } catch (err) {
                reject(err);
            }
        };

        pump();
    });
}

module.exports = async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") return res.status(200).end();
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    try {
        const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
        const { messages } = body;

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({ error: "Messages required" });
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
            streamEnded = true;
            sendEvent({
                type: "done",
                content: content || reasoning || "Sorry, no answer available.",
                reasoning: reasoning || null,
                provider: provider || null,
                model: model || null,
                fallbackError: fallbackError || null,
            });
            res.end();
        };

        const apiKey = process.env.GEMINI_API_KEY;
        const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

        if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ model, messages, stream: true }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Gemini API error (${response.status}): ${errorText.slice(0, 200)}`);
        }

        sendEvent({ type: "provider", name: "gemini", model });

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const result = await streamResponse(reader, decoder, sendEvent);

        finishStream(result.content, result.reasoning, "gemini", model, null);

    } catch (err) {
        console.error("ask-ai error:", err.message, err.stack);
        try {
            res.write(`data: ${JSON.stringify({ type: "done", content: err.message || "AI Error", reasoning: null, provider: null, model: null, fallbackError: null })}\n\n`);
            res.end();
        } catch { /* ignore */ }
    }
};
