import { useRef, useState } from "react";
import { collection, writeBatch, doc } from "firebase/firestore";
import { db } from "../firebase";
import { useFirestore } from "../context/FirestoreContext";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import Spinner from "../components/Spinner";
import { parseLocalDate, toLocalDateInputValue } from "../utils/time";
import { itemsToText, parseAmount, textToItems } from "../utils/items";

const BATCH_LIMIT = 450;

// Sel teks ("Rp 12.000", "12,000") diurai; sel angka dipakai apa adanya.
const readAmount = (row) => {
  const cell = row.Amount ?? row.amount ?? row.Nominal ?? 0;
  return typeof cell === "string" ? parseAmount(cell) : Number(cell);
};

async function commitChunkedBatch(ops) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

export default function DataExportImport({ user, onSuccess, onError }) {
  const [exportLoading, setExportLoading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const fileInputRef = useRef(null);
  const firestore = useFirestore();
  const isOnline = firestore?.isOnline ?? true;

  const handleExport = async () => {
    setExportLoading(true);
    try {
      // Data diambil dari FirestoreContext (sudah tersinkron real-time),
      // jadi ekspor tidak memakan kuota read Firestore sama sekali.
      const expenseData = (firestore?.expense.data || []).map((data) => ({
        Title: data.title || "",
        Amount: Number(data.amount || 0),
        Category: data.category || "",
        Date: toLocalDateInputValue(data.Date),
        Items: itemsToText(data.items),
        Note: data.note || "",
        Receipt: data.receiptKey || "",
      }));

      const categoryData = (firestore?.mastercategory.data || [])
        .map((data) => ({
          Name: data.name || "",
          Color: data.color || "#15803D",
          Icon: data.icon || "tag",
          Limit: Number(data.limit || 0),
        }))
        .sort((a, b) => a.Name.localeCompare(b.Name, "id"));

      const incomeData = (firestore?.income.data || []).map((data) => ({
        Title: data.title || "",
        Amount: Number(data.amount || 0),
        Date: toLocalDateInputValue(data.Date),
      }));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(expenseData, {
          header: [
            "Title",
            "Amount",
            "Category",
            "Date",
            "Items",
            "Note",
            "Receipt",
          ],
        }),
        "Expense"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(categoryData, {
          header: ["Name", "Color", "Icon", "Limit"],
        }),
        "Category"
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(incomeData, {
          header: ["Title", "Amount", "Date"],
        }),
        "Income"
      );
      XLSX.writeFile(wb, "FinDash-Data.xlsx");
    } catch (err) {
      console.error(err);
      onError?.("Gagal mengekspor data ke Excel.");
    } finally {
      setExportLoading(false);
    }
  };

  const handleImport = (file) => {
    if (!isOnline) {
      onError?.(
        "Tidak dapat mengimpor data saat offline. Hubungkan ke internet terlebih dahulu."
      );
      return;
    }

    setImportLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: "array", cellDates: true });

        const batchOps = [];
        let catAdded = 0;
        let catUpdated = 0;
        let expAdded = 0;
        let incAdded = 0;

        // 1. Sheet Kategori (upsert berdasarkan name lowercase agar tidak duplikat)
        const catSheet =
          wb.Sheets["Category"] ||
          wb.Sheets["Categories"] ||
          wb.Sheets["Kategori"];

        if (catSheet) {
          // Kategori existing diambil dari context (bukan getDocs ulang).
          const existingByName = new Map();
          (firestore?.mastercategory.data || []).forEach((c) => {
            if (c._pending) return;
            const name = String(c.name || "")
              .trim()
              .toLowerCase();
            if (name) {
              existingByName.set(name, doc(db, "mastercategory", c.id));
            }
          });

          const catRows = XLSX.utils.sheet_to_json(catSheet);
          for (const row of catRows) {
            const rawName = String(
              row.Name ?? row.name ?? row.Nama ?? ""
            ).trim();
            if (!rawName) continue;

            const key = rawName.toLowerCase();
            const color =
              String(row.Color ?? row.color ?? row.Warna ?? "#15803D").trim() ||
              "#15803D";
            const icon =
              String(row.Icon ?? row.icon ?? row.Ikon ?? "tag").trim() || "tag";
            const parsedLimit = Number(row.Limit ?? row.limit ?? 0);
            const limit =
              Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 0;

            if (existingByName.has(key)) {
              const existingRef = existingByName.get(key);
              batchOps.push((batch) =>
                batch.update(existingRef, {
                  name: rawName,
                  color,
                  icon,
                  limit,
                })
              );
              catUpdated++;
            } else {
              const newCatRef = doc(collection(db, "mastercategory"));
              existingByName.set(key, newCatRef);
              batchOps.push((batch) =>
                batch.set(newCatRef, {
                  name: rawName,
                  color,
                  icon,
                  limit,
                  uid: user.uid,
                })
              );
              catAdded++;
            }
          }
        }

        // 2. Sheet Expense
        const expSheet = wb.Sheets["Expense"] || wb.Sheets["Pengeluaran"];
        if (expSheet) {
          const rows = XLSX.utils.sheet_to_json(expSheet);
          for (const row of rows) {
            const title = String(
              row.Title ?? row.title ?? row.Judul ?? ""
            ).trim();
            const amount = readAmount(row);
            if (!title && !amount) continue;

            const parsedDate =
              parseLocalDate(row.Date ?? row.date ?? row.Tanggal) ||
              parseLocalDate(new Date());
            const newRef = doc(collection(db, "expense"));
            batchOps.push((batch) =>
              batch.set(newRef, {
                title,
                amount: Number.isFinite(amount) ? amount : 0,
                category: String(
                  row.Category ?? row.category ?? row.Kategori ?? ""
                ).trim(),
                uid: user.uid,
                Date: parsedDate,
                items: textToItems(row.Items ?? row.Barang),
                note: String(row.Note ?? row.Catatan ?? "")
                  .trim()
                  .slice(0, 500),
                receiptKey: String(row.Receipt ?? "").trim(),
              })
            );
            expAdded++;
          }
        }

        // 3. Sheet Income
        const incSheet = wb.Sheets["Income"] || wb.Sheets["Pemasukan"];
        if (incSheet) {
          const rows = XLSX.utils.sheet_to_json(incSheet);
          for (const row of rows) {
            const title = String(
              row.Title ?? row.title ?? row.Judul ?? ""
            ).trim();
            const amount = readAmount(row);
            if (!title && !amount) continue;

            const parsedDate =
              parseLocalDate(row.Date ?? row.date ?? row.Tanggal) ||
              parseLocalDate(new Date());
            const newRef = doc(collection(db, "income"));
            batchOps.push((batch) =>
              batch.set(newRef, {
                title,
                amount: Number.isFinite(amount) ? amount : 0,
                uid: user.uid,
                Date: parsedDate,
              })
            );
            incAdded++;
          }
        }

        if (batchOps.length === 0) {
          onError?.("Tidak ada baris valid yang ditemukan pada file Excel.");
          return;
        }

        await commitChunkedBatch(batchOps);

        onSuccess?.(
          `Impor berhasil! ${expAdded} pengeluaran, ${incAdded} pemasukan, serta ${catAdded} kategori baru & ${catUpdated} kategori diperbarui.`
        );
      } catch (err) {
        console.error(err);
        onError?.("Gagal mengimpor data dari Excel.");
      } finally {
        setImportLoading(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDownloadTemplate = () => {
    const expenseData = [
      {
        Title: "Makan Siang",
        Amount: 50000,
        Category: "Pangan",
        Date: "2026-11-01",
      },
    ];
    const categoryData = [
      {
        Name: "Pangan",
        Color: "#15803D",
        Icon: "utensils",
        Limit: 1500000,
      },
    ];
    const incomeData = [
      { Title: "Gaji Bulanan", Amount: 5000000, Date: "2026-11-01" },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(expenseData),
      "Expense"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(categoryData),
      "Category"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(incomeData),
      "Income"
    );
    XLSX.writeFile(wb, "Import-Template.xlsx");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={handleExport}
          disabled={exportLoading}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 hover:bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {exportLoading ? (
            <>
              <Spinner size={16} />
              Mengekspor...
            </>
          ) : (
            <>
              <Download size={16} />
              Ekspor Excel
            </>
          )}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => {
            if (e.target.files[0]) {
              handleImport(e.target.files[0]);
              e.target.value = "";
            }
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importLoading || !isOnline}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-green-700 dark:border-green-500 px-4 py-2.5 text-sm font-semibold text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {importLoading ? (
            <>
              <Spinner size={16} />
              Mengimpor...
            </>
          ) : (
            <>
              <Upload size={16} />
              Impor Excel
            </>
          )}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Format .xlsx: Expense, Category, Income
        </span>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700 dark:text-green-400 hover:underline"
        >
          <FileSpreadsheet size={14} />
          Unduh Template
        </button>
      </div>
    </div>
  );
}
