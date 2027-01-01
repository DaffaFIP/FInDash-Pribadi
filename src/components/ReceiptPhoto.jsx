import { useEffect, useState } from "react";
import { auth } from "../firebase";
import { fetchReceiptUrl } from "../utils/receipts";
import Spinner from "./Spinner";

// Foto struk tersimpan; langsung dimuat saat tampil.
export default function ReceiptPhoto({ receiptKey }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let blobUrl = "";
    fetchReceiptUrl(auth.currentUser, receiptKey)
      .then((result) => {
        if (!active) return URL.revokeObjectURL(result);
        blobUrl = result;
        setUrl(result);
      })
      .catch((err) => {
        const timedOut = err.message.startsWith("Koneksi terlalu lama");
        if (active) setError(timedOut ? err.message : "Foto struk tidak dapat dimuat.");
      });
    return () => {
      active = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [receiptKey, attempt]);

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">Foto struk</h3>
      {error ? (
        <div role="alert" className="text-sm text-rose-700 dark:text-rose-400">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              setError("");
              setAttempt((count) => count + 1);
            }}
            className="min-h-11 px-1 font-semibold text-green-700 dark:text-green-400 hover:underline"
          >
            Coba lagi
          </button>
        </div>
      ) : url ? (
        <a href={url} target="_blank" rel="noreferrer" aria-label="Buka foto struk ukuran penuh" className="block">
          <img
            src={url}
            alt="Foto struk"
            className="max-h-72 w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-slate-50 dark:bg-[#0C1210] object-contain"
          />
        </a>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
          <Spinner size={16} />
          Memuat foto struk...
        </p>
      )}
    </div>
  );
}
