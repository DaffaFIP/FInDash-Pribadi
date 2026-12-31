// Isi emulator lokal dengan akun uji dan kategori. Jalankan saat emulator hidup.
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const DOCS = "http://127.0.0.1:8080/v1/projects/demo-findash/databases/(default)/documents";

// Akun uji khusus emulator, bukan akun asli.
const account = { email: "uji@findash.test", password: "uji-lokal-123", returnSecureToken: true };

const post = async (url, body, headers = {}) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, data: await res.json() };
};

let user = await post(`${AUTH}/accounts:signUp?key=demo-key`, account);
if (!user.ok) {
  console.log("Akun uji sudah ada, data tidak ditambah lagi.");
  process.exit(0);
}

for (const [name, color] of [["Belanja Bulanan", "#15803D"], ["Makan", "#D97706"], ["Transport", "#2563EB"]]) {
  const res = await post(
    `${DOCS}/mastercategory`,
    {
      fields: {
        name: { stringValue: name },
        color: { stringValue: color },
        icon: { stringValue: "tag" },
        limit: { integerValue: "2000000" },
        uid: { stringValue: user.data.localId },
      },
    },
    { Authorization: "Bearer owner" },
  );
  if (!res.ok) throw new Error(JSON.stringify(res.data));
}
console.log(`Siap. Masuk dengan ${account.email} (sandi ada di scripts/seed-emulator.mjs).`);
