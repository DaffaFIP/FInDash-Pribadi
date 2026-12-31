export const GUEST_UID = "findash-guest"; // sama dengan api/_guest.js

export const isGuest = (user) => user?.uid === GUEST_UID;
