/* global __ADMIN_EMAIL__, process */
// Satu-satunya super user, dari env admin_email. Dipakai server (penegakan) dan browser (tampilan menu).
// Browser menerimanya lewat `define` di vite.config.js; server membaca process.env.
export const superuserEmail = () =>
    (typeof __ADMIN_EMAIL__ === "string" ? __ADMIN_EMAIL__ : process.env.admin_email || "").trim().toLowerCase();

export function isSuperuser(user) {
    const email = superuserEmail();
    // Env kosong = tidak ada admin sama sekali.
    return email !== "" && user?.email?.toLowerCase() === email && user.emailVerified === true;
}
