// Isi emulator lokal dengan akun uji dan kategori. Jalankan saat emulator hidup.
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const DOCS = "http://127.0.0.1:8080/v1/projects/demo-findash/databases/(default)/documents";

// Akun Google palsu khusus emulator, bukan akun asli.
const email = "uji@findash.test";
const idToken = JSON.stringify({ sub: "uji-google", email, email_verified: true });

const post = async (url, body, headers = {}) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, data: await res.json() };
};

const user = await post(`${AUTH}/accounts:signInWithIdp?key=demo-key`, {
  requestUri: "http://localhost",
  postBody: `providerId=google.com&id_token=${encodeURIComponent(idToken)}`,
  returnSecureToken: true,
});
if (!user.ok) throw new Error(JSON.stringify(user.data));
if (!user.data.isNewUser) {
  console.log("Akun uji sudah ada, data tidak ditambah lagi.");
  process.exit(0);
}

for (const [name, color, icon] of [["Belanja Bulanan", "#15803D", "cart-shopping"], ["Makan", "#D97706", "utensils"], ["Transport", "#2563EB", "car"]]) {
  const res = await post(
    `${DOCS}/mastercategory`,
    {
      fields: {
        name: { stringValue: name },
        color: { stringValue: color },
        icon: { stringValue: icon },
        limit: { integerValue: "2000000" },
        uid: { stringValue: user.data.localId },
      },
    },
    { Authorization: "Bearer owner" },
  );
  if (!res.ok) throw new Error(JSON.stringify(res.data));
}
console.log(`Siap. Masuk lewat tombol Google, pilih ${email}.`);
