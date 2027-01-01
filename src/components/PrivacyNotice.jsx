import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import useModalA11y from "../hooks/useModalA11y";
import { needsPrivacyNotice } from "../utils/privacyNotice.js";

export default function PrivacyNotice({ user }) {
  const [noticeUid, setNoticeUid] = useState(null);
  const isOpen = Boolean(user) && noticeUid === user.uid;
  const close = () => setNoticeUid(null);
  const { modalRef, handleBackdropClick } = useModalA11y(isOpen, close);

  useEffect(() => {
    let stale = false;
    needsPrivacyNotice(user).then((needed) => {
      if (!stale && needed) setNoticeUid(user.uid);
    });
    return () => {
      // User berganti: buang hasil cek dan popup milik akun lama.
      stale = true;
      setNoticeUid(null);
    };
    // Hanya cek ulang saat akun berganti, bukan saat objek user berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  if (!isOpen) return null;

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-notice-title"
        aria-describedby="privacy-notice-text"
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 shadow-xl outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <AlertTriangle size={20} />
            </div>
            <h2
              id="privacy-notice-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Data Anda dapat dibaca developer
            </h2>
          </div>

          <button
            type="button"
            onClick={close}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <p
          id="privacy-notice-text"
          className="mt-4 text-sm text-slate-700 dark:text-slate-300"
        >
          Data yang Anda simpan di aplikasi ini tidak terlindungi dari developer
          dan dapat dibaca olehnya. Jangan masukkan informasi rahasia.
        </p>
      </div>
    </div>
  );
}
