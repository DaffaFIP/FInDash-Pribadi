import { useEffect, useRef, useState } from "react";
import { Camera, ImageIcon } from "lucide-react";
import { auth } from "../firebase";
import { compressImage, scanReceipt } from "../utils/receipts";
import Spinner from "./Spinner";

const BUTTON =
  "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] p-3 text-sm font-semibold text-slate-700 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-[#1B2622] focus-within:ring-2 focus-within:ring-green-600/30";

export default function ReceiptScanner({ categories, onScanned, onBusyChange, disabled }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Hasil yang datang setelah komponen hilang (pindah ke Pemasukan) diabaikan.
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      onBusyChange?.(false);
    };
  }, [onBusyChange]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // agar file yang sama bisa dipilih lagi
    if (!file) return;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      const image = await compressImage(file).catch(() => {
        throw new Error("Gambar tidak bisa dibuka. Gunakan format JPG atau PNG.");
      });
      if (!alive.current) return;
      const result = await scanReceipt(auth.currentUser, image, categories);
      if (alive.current) onScanned(result, image);
    } catch (err) {
      if (alive.current) setError(err.message || "Gagal membaca gambar. Coba lagi.");
    } finally {
      if (alive.current) {
        setBusy(false);
        onBusyChange?.(false);
      }
    }
  };

  const inactive = busy || disabled;

  return (
    <div>
      <div className="flex gap-2">
        {[
          { label: "Foto struk", Icon: Camera, capture: "environment" },
          { label: "Pilih gambar", Icon: ImageIcon },
        ].map(({ label, Icon, capture }) => (
          <label key={label} className={`${BUTTON} ${inactive ? "pointer-events-none opacity-60" : ""}`}>
            <Icon size={16} />
            {label}
            <input
              type="file"
              accept="image/*"
              capture={capture}
              onChange={handleFile}
              disabled={inactive}
              className="sr-only"
            />
          </label>
        ))}
      </div>

      {busy && (
        <p role="status" className="mt-2 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <Spinner size={16} />
          Membaca gambar...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
