// Popup privasi: tampil untuk pengguna yang belum ditandai "dikenal" (custom claim `known`) oleh super admin.
import { isGuest } from "./guest.js";
import { isSuperuser } from "./superuser.js";

export async function needsPrivacyNotice(user) {
    if (!user || isGuest(user) || isSuperuser(user)) return false;
    try {
        // Token dipaksa baru supaya perubahan tanda berlaku tanpa menunggu 1 jam.
        const { claims } = await user.getIdTokenResult(true);
        return claims.known !== true;
    } catch {
        // Gagal cek atau offline: jangan ganggu aplikasi.
        return false;
    }
}
