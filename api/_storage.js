// Penyimpanan foto struk: receipts/<uid>/<key> di Cloudflare R2.
// Tanpa env R2 (atau mode emulator) dipakai folder lokal storage/receipts/.
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { AwsClient } = require("aws4fetch");

const ROOT = path.join(__dirname, "..", "storage", "receipts");

// uid dan key dicek ketat supaya path tidak bisa keluar dari folder pengguna.
const validUid = (uid) => typeof uid === "string" && /^[A-Za-z0-9_-]+$/.test(uid);
const validKey = (key) => typeof key === "string" && /^[0-9a-f-]{36}\.jpg$/.test(key);

// null = R2 tidak dipakai.
function r2() {
    const env = process.env;
    // Mode emulator lokal tidak boleh menyentuh bucket asli.
    if (!env.VERCEL && env.FIRESTORE_EMULATOR_HOST) return null;
    const { CLOUDFLARE_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey, R2_BUCKET: bucket } = env;
    if (!account || !accessKeyId || !secretAccessKey || !bucket) return null;

    const client = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 2 });
    const base = `https://${account}.r2.cloudflarestorage.com/${bucket}`;
    return async (suffix, options = {}) => {
        const res = await client.fetch(base + suffix, { ...options, signal: AbortSignal.timeout(10000) });
        // 404 saat GET = foto tidak ada; status lain yang gagal = error.
        if (!res.ok && !(res.status === 404 && !options.method)) throw new Error(`R2 HTTP ${res.status}`);
        return res;
    };
}

const objectPath = (uid, key) => `/receipts/${uid}/${key}`;

// null = penyimpanan belum tersedia (disk Vercel tidak permanen).
async function saveReceipt(uid, buffer) {
    if (!validUid(uid)) throw new Error("Invalid uid");
    const key = `${randomUUID()}.jpg`;
    const request = r2();
    if (request) {
        await request(objectPath(uid, key), { method: "PUT", body: buffer, headers: { "Content-Type": "image/jpeg" } });
        return key;
    }
    if (process.env.VERCEL) return null;
    await fs.mkdir(path.join(ROOT, uid), { recursive: true });
    await fs.writeFile(path.join(ROOT, uid, key), buffer);
    return key;
}

async function readReceipt(uid, key) {
    if (!validUid(uid) || !validKey(key)) return null;
    const request = r2();
    if (request) {
        const res = await request(objectPath(uid, key));
        return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    }
    try {
        return await fs.readFile(path.join(ROOT, uid, key));
    } catch (err) {
        if (err.code === "ENOENT") return null;
        throw err;
    }
}

async function deleteReceipt(uid, key) {
    if (!validUid(uid) || !validKey(key)) return;
    const request = r2();
    if (request) await request(objectPath(uid, key), { method: "DELETE" });
    // Termasuk salinan lama di disk lokal.
    if (!process.env.VERCEL) await fs.rm(path.join(ROOT, uid, key), { force: true });
}

async function deleteAllReceipts(uid) {
    if (!validUid(uid)) return;
    const request = r2();
    if (request) {
        let token = "";
        do {
            const query = new URLSearchParams({ "list-type": "2", prefix: `receipts/${uid}/` });
            if (token) query.set("continuation-token", token);
            const xml = await (await request(`?${query}`)).text();
            const keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]);
            for (let i = 0; i < keys.length; i += 20) {
                await Promise.all(keys.slice(i, i + 20).map((k) => request(`/${k}`, { method: "DELETE" })));
            }
            token = xml.match(/<NextContinuationToken>([^<]+)</)?.[1] ?? "";
        } while (token);
    }
    if (!process.env.VERCEL) await fs.rm(path.join(ROOT, uid), { recursive: true, force: true });
}

module.exports = { saveReceipt, readReceipt, deleteReceipt, deleteAllReceipts };
