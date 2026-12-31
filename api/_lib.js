// Helper bersama untuk fungsi di api/. Awalan "_" membuat Vercel tidak
// menjadikannya endpoint.

// Verifikasi Firebase ID token lewat Identity Toolkit REST API (tanpa
// firebase-admin). Lookup token gratis dan tidak memakai kuota Firestore.
// Emulator Auth hanya untuk pengembangan lokal; di Vercel selalu Google asli.
function identityBase() {
    const emulator = !process.env.VERCEL && process.env.FIREBASE_AUTH_EMULATOR_HOST;
    return emulator
        ? `http://${emulator}/identitytoolkit.googleapis.com`
        : "https://identitytoolkit.googleapis.com";
}

async function verifyFirebaseUser(req) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return null;

    const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
    if (!apiKey) throw new Error("FIREBASE_API_KEY not configured");

    const r = await fetch(
        `${identityBase()}/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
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

// Primary model first, then fallbacks (GEMINI_FALLBACK_MODELS, comma-separated).
function geminiModels() {
    return [
        process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        ...(process.env.GEMINI_FALLBACK_MODELS || "gemini-2.5-flash,gemini-2.5-flash-lite").split(","),
    ].map((m) => m.trim()).filter((m, i, all) => m && all.indexOf(m) === i);
}

// Transient errors (overloaded / rate limited): retry the next model.
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

// Body = body chat completions tanpa `model`.
async function callGemini(body) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

    let lastError = "";
    for (const model of geminiModels()) {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ model, ...body }),
        });
        if (response.ok) return { response, model };
        const errorText = await response.text();
        lastError = `Gemini API error (${response.status}, ${model}): ${errorText.replace(/\s+/g, " ").slice(0, 200)}`;
        console.error("gemini:", lastError);
        if (!RETRYABLE.has(response.status)) break;
    }
    throw new Error(lastError);
}

module.exports = { verifyFirebaseUser, geminiModels, callGemini };
