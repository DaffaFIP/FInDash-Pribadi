// Satu-satunya super user. Dipakai server (penegakan) dan browser (tampilan menu).
export const SUPERUSER_EMAIL = "daffafip@gmail.com";

export function isSuperuser(user) {
    return user?.email === SUPERUSER_EMAIL && user.emailVerified === true;
}
