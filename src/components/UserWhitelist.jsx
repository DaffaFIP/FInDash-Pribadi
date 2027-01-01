import { useState, useEffect } from "react";

import Spinner from "./Spinner";

const hintClass = "text-xs text-slate-500 dark:text-slate-400";
const errorClass =
  "rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300";

async function callApi(user, body) {
  let response;
  try {
    response = await fetch("/api/admin-users", {
      method: body ? "PUT" : "GET",
      headers: {
        Authorization: `Bearer ${await user.getIdToken()}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error("Tidak bisa menghubungi server. Periksa koneksi Anda.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(data?.error || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

export default function UserWhitelist({ user }) {
  const [users, setUsers] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let cancelled = false;
    callApi(user).then(
      (data) => {
        if (!cancelled) setUsers(data.users);
      },
      (error) => {
        if (!cancelled) setLoadError(error.message);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const toggle = async (uid, known) => {
    setSaving((current) => [...current, uid]);
    setSaveError("");
    try {
      const saved = await callApi(user, { uid, known });
      setUsers((current) =>
        current.map((row) =>
          row.uid === saved.uid ? { ...row, known: saved.known } : row
        )
      );
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving((current) => current.filter((id) => id !== uid));
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-6 sm:px-6">
      <section className="rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Pengguna
          </h2>
          <p className={`mt-1 ${hintClass}`}>
            Yang ditandai &quot;Dikenal&quot; tidak melihat peringatan privasi.
            Berlaku saat mereka membuka aplikasi berikutnya.
          </p>
        </div>

        {!users && !loadError && (
          <p className={`flex items-center gap-2 ${hintClass}`}>
            <Spinner size={16} />
            Memuat pengguna...
          </p>
        )}

        {!users && loadError && (
          <div className="space-y-3">
            <div role="alert" className={errorClass}>
              {loadError}
            </div>
            <button
              type="button"
              onClick={() => {
                setLoadError("");
                setAttempt((n) => n + 1);
              }}
              className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition cursor-pointer"
            >
              Coba lagi
            </button>
          </div>
        )}

        {saveError && (
          <div role="alert" className={errorClass}>
            {saveError}
          </div>
        )}

        {users?.length === 0 && (
          <p className={hintClass}>Belum ada pengguna lain.</p>
        )}

        {users?.length > 0 && (
          <ul className="divide-y divide-[#E4E6E1] dark:divide-[#263530]">
            {users.map((row) => (
              <li
                key={row.uid}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 break-words">
                    {row.name || "(tanpa nama)"}
                  </p>
                  <p className={`${hintClass} break-all`}>{row.email}</p>
                  <p className={hintClass}>
                    Login terakhir{" "}
                    {new Date(row.lastSignIn).toLocaleString("id-ID")}
                  </p>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.known}
                    disabled={saving.includes(row.uid)}
                    onChange={(e) => toggle(row.uid, e.target.checked)}
                    className="size-4 accent-green-700 cursor-pointer disabled:cursor-not-allowed"
                  />
                  Dikenal
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
