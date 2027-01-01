import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
/* eslint-disable react-refresh/only-export-components */
import {
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  doc,
  enableNetwork,
  disableNetwork,
} from "firebase/firestore";
import { db } from "../firebase";
import { removeAllReceipts, removeReceipt } from "../utils/receipts";


const BATCH_LIMIT = 450;

async function commitChunkedBatch(ops) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

const FirestoreCtx = createContext(null);

export function FirestoreProvider({ user, children }) {
  const [expenseState, setExpenseState] = useState({
    data: [], loading: true, fromCache: true, error: null,
  });
  const [incomeState, setIncomeState] = useState({
    data: [], loading: true, fromCache: true, error: null,
  });
  const [catState, setCatState] = useState({
    data: [], loading: true, fromCache: true, error: null,
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [writeError, setWriteError] = useState(null);
  // Data pengeluaran terbaru, untuk cek foto yang masih dipakai data lain.
  const expensesRef = useRef([]);
  const pendingWrites = [expenseState, incomeState, catState].reduce(
    (count, state) => count + state.data.filter((item) => item._pending).length,
    0
  );
  const reportError = useCallback((error) => {
    console.warn("Firestore write failed:", error);
    setWriteError(error);
  }, []);

  const sortByDateDesc = (items) =>
    [...items].sort((a, b) => {
      const diff = (b.Date || 0) - (a.Date || 0);
      return diff !== 0 ? diff : b.id.localeCompare(a.id);
    });

  useEffect(() => {
    if (!user) return;
    const unsubs = [];

    const collections = [
      { name: "expense", setter: setExpenseState },
      { name: "income", setter: setIncomeState },
      { name: "mastercategory", setter: setCatState },
    ];

    collections.forEach(({ name, setter }) => {
      const q = query(collection(db, name), where("uid", "==", user.uid));

      // Cukup satu listener: snapshot pertama langsung datang dari cache
      // IndexedDB (gratis), lalu diperbarui dari server. getDocs() terpisah
      // sebelumnya membuat setiap dokumen ditagih 2x setiap kali app dibuka.
      const unsub = onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snap) => {
          const data = snap.docs.map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              ...raw,
              Date: raw.Date?.toDate ? raw.Date.toDate() : raw.Date,
              _pending: d.metadata.hasPendingWrites,
            };
          });
          if (name === "expense") expensesRef.current = data;
          setter({
            data: name === "mastercategory" ? data : sortByDateDesc(data),
            loading: false,
            fromCache: snap.metadata.fromCache,
            error: null,
          });
        },
        (err) => {
          console.warn("Listener error for", name, err);
          setter((prev) => ({
            ...prev,
            loading: false,
            error: "Failed to load data",
          }));
        }
      );
      unsubs.push(unsub);
    });

    return () => unsubs.forEach((u) => u());
  }, [user]);

  useEffect(() => {
    const goOffline = () => {
      setIsOnline(false);
      disableNetwork(db).catch(() => {});
    };
    const goOnline = () => {
      enableNetwork(db)
        .then(() => setIsOnline(true))
        .catch(() => setIsOnline(true));
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    try {
      const key = "findash_offline_queue";
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      for (const item of items) {
        if (!["pending", "syncing", "failed"].includes(item.status)) continue;
        const ref = doc(db, item.collection, item.docId);
        const data = { ...item.data };
        if (item.collection !== "mastercategory" && data.Date != null) {
          data.Date = new Date(data.Date);
        }
        if (item.type === "add") {
          setDoc(ref, { ...data, uid: user.uid }).catch((error) =>
            console.warn("Legacy queue item failed:", item.id, error)
          );
        } else if (item.type === "update") {
          updateDoc(ref, data).catch((error) =>
            console.warn("Legacy queue item failed:", item.id, error)
          );
        } else if (item.type === "delete") {
          deleteDoc(ref).catch((error) =>
            console.warn("Legacy queue item failed:", item.id, error)
          );
        }
      }
      localStorage.removeItem(key);
    } catch (error) {
      console.warn("Legacy queue migration failed:", error);
    }
  }, [user]);

  // Hapus foto di R2 bila tidak dipakai pengeluaran lain.
  const releaseReceipt = useCallback((id, key) => {
    const stillUsed = expensesRef.current.some(
      (item) => item.id !== id && item.receiptKey === key
    );
    if (!stillUsed) return removeReceipt(user, key);
  }, [user]);

  const addExpense = useCallback(async (data) => {
    const ref = doc(collection(db, "expense"));
    setDoc(ref, { ...data, uid: user.uid, Date: new Date(data.Date) }).catch((error) => {
      reportError(error);
      // Data ditolak Firebase: fotonya jangan tertinggal di R2.
      return releaseReceipt(ref.id, data.receiptKey);
    });
  }, [user, reportError, releaseReceipt]);

  const updateExpense = useCallback(async (id, data) => {
    const docData = { ...data, Date: new Date(data.Date) };
    delete docData.id;
    updateDoc(doc(db, "expense", id), docData).catch(reportError);
  }, [reportError]);

  const deleteExpense = useCallback(async (id) => {
    const key = expensesRef.current.find((item) => item.id === id)?.receiptKey;
    deleteDoc(doc(db, "expense", id))
      // Hanya setelah data benar-benar terhapus.
      .then(() => releaseReceipt(id, key))
      .catch(reportError);
  }, [reportError, releaseReceipt]);

  const addIncome = useCallback(async (data) => {
    const ref = doc(collection(db, "income"));
    setDoc(ref, { ...data, uid: user.uid, Date: new Date(data.Date) }).catch(reportError);
  }, [user, reportError]);

  const updateIncome = useCallback(async (id, data) => {
    const docData = { ...data, Date: new Date(data.Date) };
    delete docData.id;
    updateDoc(doc(db, "income", id), docData).catch(reportError);
  }, [reportError]);

  const deleteIncome = useCallback(async (id) => {
    deleteDoc(doc(db, "income", id)).catch(reportError);
  }, [reportError]);

  const addCategory = useCallback(async (data) => {
    const ref = doc(collection(db, "mastercategory"));
    setDoc(ref, { ...data, uid: user.uid }).catch(reportError);
  }, [user, reportError]);

  const updateCategory = useCallback(async (id, data) => {
    const docData = { ...data };
    delete docData.id;
    updateDoc(doc(db, "mastercategory", id), docData).catch(reportError);
  }, [reportError]);

  const deleteCategory = useCallback(async (id) => {
    deleteDoc(doc(db, "mastercategory", id)).catch(reportError);
  }, [reportError]);

  const deleteAllUserData = useCallback(async ({ deletePhotos = true } = {}) => {
    if (!user) {
      throw new Error("Anda harus masuk terlebih dahulu untuk menghapus data.");
    }
    if (!isOnline) {
      throw new Error(
        "Tidak dapat menghapus seluruh data saat offline. Hubungkan ke internet terlebih dahulu."
      );
    }

    const [expSnap, incSnap, catSnap] = await Promise.all([
      getDocs(query(collection(db, "expense"), where("uid", "==", user.uid))),
      getDocs(query(collection(db, "income"), where("uid", "==", user.uid))),
      getDocs(
        query(collection(db, "mastercategory"), where("uid", "==", user.uid))
      ),
    ]);

    const deleteOps = [expSnap, incSnap, catSnap].flatMap((snap) =>
      snap.docs.map((d) => (batch) => batch.delete(d.ref))
    );

    await commitChunkedBatch(deleteOps);

    // Foto dihapus belakangan: bila hapus data gagal, foto tetap ada.
    const photosFailed = deletePhotos && !(await removeAllReceipts(user));

    return {
      expense: expSnap.size,
      income: incSnap.size,
      mastercategory: catSnap.size,
      photosFailed,
    };
  }, [isOnline, user]);

  const value = {
    expense: expenseState,
    income: incomeState,
    mastercategory: catState,
    isOnline,
    pendingWrites,
    writeError,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
    addCategory,
    updateCategory,
    deleteCategory,
    deleteAllUserData,
  };

  return (
    <FirestoreCtx.Provider value={value}>{children}</FirestoreCtx.Provider>
  );
}

export function useFirestore() {
  return useContext(FirestoreCtx);
}
