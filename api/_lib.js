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

async function getFirebaseUser(req) {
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
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: user.email || "", emailVerified: user.emailVerified === true };
}

async function verifyFirebaseUser(req) {
    return (await getFirebaseUser(req))?.uid || null;
}

// Body = body chat completions tanpa `model`. Model dicoba berurutan; gagal apa
// pun (termasuk 400/404 dari salah ketik nama model) lanjut ke berikutnya.
async function callGemini(body, models) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

    let lastError = "";
    for (const model of models) {
        try {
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
        } catch (error) {
            lastError = `Gemini API error (${model}): ${error.message}`;
        }
        console.error("gemini:", lastError);
    }
    throw new Error(lastError);
}

module.exports = { getFirebaseUser, verifyFirebaseUser, callGemini };
