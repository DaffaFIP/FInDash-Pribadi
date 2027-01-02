import { useEffect, useRef, useState } from "react";
import { Camera, ImageIcon, X } from "lucide-react";
import { auth } from "../firebase";
import { compressImage, scanReceipt } from "../utils/receipts";
import Spinner from "./Spinner";

const BUTTON =
  "flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm font-semibold text-slate-700 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-[#1B2622] focus-within:ring-2 focus-within:ring-green-600/30";

const ACTION =
  "inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-semibold transition hover:underline focus-within:ring-2 focus-within:ring-green-600/30 disabled:cursor-not-allowed disabled:opacity-60";

function FileButton({ className, capture, disabled, onFile, children }) {
  // Kamera hanya menghasilkan gambar; pemilih file juga menerima PDF.
  return (
    <label className={`${className} ${disabled ? "pointer-events-none opacity-60" : ""}`}>
      {children}
      <input
        type="file"
        accept={capture ? "image/*" : "image/*,application/pdf"}
        capture={capture}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // agar file yang sama bisa dipilih lagi
          if (file) onFile(file);
        }}
        disabled={disabled}
        className="sr-only"
      />
    </label>
  );
}

// Satu area untuk foto struk: pilih, dibaca, berhasil, atau gagal.
export default function ReceiptScanner({
  photo,
  onPhotoChange,
  categories,
  onScanned,
  onBusyChange,
  keptLabels,
  onUseScan,
  reviewing,
  guest,
  disabled,
}) {
  const [status, setStatus] = useState("idle"); // idle | busy | done | failed
  const [error, setError] = useState("");
  const running = useRef(null); // AbortController scan yang sedang berjalan
  const zoomRef = useRef(null);
  // Isian form bisa berubah selama scan, jadi pakai callback terbaru.
  const onScannedRef = useRef(onScanned);

  useEffect(() => {
    onScannedRef.current = onScanned;
  }, [onScanned]);

  // Hasil yang datang setelah komponen hilang (pindah ke Pemasukan) diabaikan.
  useEffect(
    () => () => {
      running.current?.abort();
      onBusyChange(false);
    },
    [onBusyChange]
  );

  const run = async (file) => {
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    setStatus("busy");
    setError("");
    onBusyChange(true);
    let next = "done";
    let message = "";
    try {
      let image = photo;
      if (file) {
        try {
          image = await compressImage(file);
        } catch (err) {
          next = "idle";
          throw new Error(err.friendly ? err.message : "File tidak bisa dibuka. Gunakan JPG, PNG, atau PDF.", { cause: err });
        }
        if (signal.aborted) return;
        onPhotoChange(image);
        next = "done";
      }
      const result = await scanReceipt(auth.currentUser, image, categories, signal);
      if (!signal.aborted) onScannedRef.current(result);
    } catch (err) {
      if (next === "done") next = "failed";
      message = err.message || "Gagal membaca gambar. Coba lagi.";
    } finally {
      if (!signal.aborted) {
        setStatus(next);
        setError(message);
        onBusyChange(false);
      }
    }
  };

  const stop = () => {
    running.current?.abort();
    setStatus("idle");
    setError("");
    onBusyChange(false);
  };

  const busy = status === "busy";
  const alert = error && (
    <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
      {error}
      {status === "failed" && !guest && " Foto tetap dilampirkan."}
    </p>
  );

  if (!photo && !busy) {
    if (reviewing) return null;
    return (
      <div className="space-y-2">
        <div className="flex gap-2">
          {/* Di desktop `capture` diabaikan browser, jadi cukup satu tombol. */}
          <FileButton
            className={`${BUTTON} hidden pointer-coarse:flex`}
            capture="environment"
            disabled={disabled}
            onFile={run}
          >
            <Camera size={16} />
            Foto struk
          </FileButton>
          <FileButton className={`${BUTTON} flex`} disabled={disabled} onFile={run}>
            <ImageIcon size={16} />
            Pilih file
          </FileButton>
        </div>
        {alert}
      </div>
    );
  }

  const src = photo && `data:image/jpeg;base64,${photo}`;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#E4E6E1] dark:border-[#263530] p-3">
      {photo ? (
        <button
          type="button"
          onClick={() => zoomRef.current?.showModal()}
          aria-label="Perbesar foto struk"
          className="shrink-0 cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          <img
            src={src}
            alt="Pratinjau foto struk"
            className="h-24 w-20 rounded-lg border border-[#E4E6E1] dark:border-[#263530] object-cover"
          />
        </button>
      ) : (
        <div className="h-24 w-20 shrink-0 rounded-lg bg-slate-100 dark:bg-[#0C1210]" />
      )}

      <div className="min-w-0 flex-1">
        {busy ? (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <Spinner size={16} />
            Membaca gambar...
          </p>
        ) : (
          alert || (
            <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
              {status !== "done" || reviewing
                ? "Foto struk terlampir."
                : keptLabels.length > 0
                  ? `Isian Anda tidak diubah, tetapi berbeda dari foto: ${keptLabels.join(", ")}.`
                  : "Terisi dari foto. Periksa lagi sebelum menyimpan."}
            </p>
          )
        )}
        {guest && (
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Akun demo dipakai bersama: foto yang disimpan bisa dilihat pengunjung lain.
          </p>
        )}

        <div className="-ml-2 mt-1 flex flex-wrap">
          {busy ? (
            <button type="button" onClick={stop} className={`${ACTION} text-slate-700 dark:text-slate-300`}>
              Batal
            </button>
          ) : (
            <>
              {status === "done" && !reviewing && keptLabels.length > 0 && (
                <button
                  type="button"
                  onClick={onUseScan}
                  disabled={disabled}
                  className={`${ACTION} text-green-700 dark:text-green-400`}
                >
                  Pakai hasil scan
                </button>
              )}
              {status === "failed" && (
                <button
                  type="button"
                  onClick={() => run()}
                  disabled={disabled}
                  className={`${ACTION} text-green-700 dark:text-green-400`}
                >
                  Coba lagi
                </button>
              )}
              {!reviewing && (
                <FileButton
                  className={`${ACTION} text-slate-700 dark:text-slate-300`}
                  disabled={disabled}
                  onFile={run}
                >
                  Ganti
                </FileButton>
              )}
              <button
                type="button"
                onClick={() => {
                  stop();
                  onPhotoChange("");
                }}
                disabled={disabled}
                aria-label="Hapus foto"
                className={`${ACTION} text-rose-700 dark:text-rose-400`}
              >
                Hapus
              </button>
            </>
          )}
        </div>
      </div>

      {photo && (
        <dialog
          ref={zoomRef}
          aria-label="Foto struk"
          // Esc dan Tab di sini jangan sampai ke popup Catat Transaksi.
          onKeyDown={(e) => e.stopPropagation()}
          onClick={() => zoomRef.current?.close()}
          className="m-auto max-h-[95dvh] max-w-[95vw] overflow-auto rounded-xl bg-white dark:bg-[#141D1A] backdrop:bg-slate-950/80"
        >
          <button
            type="button"
            aria-label="Tutup foto"
            className="fixed right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 shadow-md dark:bg-[#1F2B27] dark:text-slate-200"
          >
            <X size={20} />
          </button>
          <img src={src} alt="Foto struk" className="block max-h-[95dvh] max-w-full object-contain" />
        </dialog>
      )}
    </div>
  );
}
