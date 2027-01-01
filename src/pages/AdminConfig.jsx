import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { Plus, RotateCcw, Trash2 } from "lucide-react";

import Spinner from "../components/Spinner";
import UserWhitelist from "../components/UserWhitelist";
import { isSuperuser } from "../utils/superuser";

const MAX_FALLBACKS = 5;
const MAX_PROMPT_CHARS = 8000;
const CHAT_VARS = [
  "tanggal",
  "kategori",
  "rentang_data",
  "jumlah_pengeluaran",
  "jumlah_pemasukan",
  "pemasukan_bulan_ini",
  "pengeluaran_bulan_ini",
];
const RECEIPT_VARS = ["kategori"];

const cardClass =
  "rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-6 space-y-4";
const fieldClass =
  "w-full rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#0C1210] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-600/20 disabled:opacity-60 disabled:cursor-not-allowed";
const buttonClass =
  "inline-flex items-center gap-1.5 rounded-xl border border-[#E4E6E1] dark:border-[#263530] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-green-600 hover:text-green-700 dark:hover:text-green-400 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const labelClass = "text-sm font-medium text-slate-700 dark:text-slate-300";
const hintClass = "text-xs text-slate-500 dark:text-slate-400";
const warningClass = "text-xs font-medium text-amber-700 dark:text-amber-400";
const errorClass =
  "rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300";

async function callApi(user, body) {
  let response;
  try {
    response = await fetch("/api/admin-config", {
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

// Prompt kosong di server berarti bawaan; di layar ditampilkan isi bawaannya.
const toForm = ({ stored, defaults }) => ({
  model: stored.model,
  fallbackModels: stored.fallbackModels,
  chatPrompt: stored.chatPrompt || defaults.chatPrompt,
  receiptPrompt: stored.receiptPrompt || defaults.receiptPrompt,
});

// Prompt yang sama dengan bawaan tidak disimpan, agar pembaruan bawaan tetap berlaku.
const promptToSave = (value, fallback) =>
  value.trim() === fallback.trim() ? "" : value;

function ModelSelect({ value, onChange, models, emptyLabel, ...props }) {
  const missing = value && !models?.includes(value);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={!models}
      className={fieldClass}
      {...props}
    >
      <option value="">{emptyLabel}</option>
      {missing && (
        <option value={value}>
          {models ? `${value} (tidak tersedia)` : value}
        </option>
      )}
      {models?.map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
}

function ResetButton({ onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`Kembalikan ${label} ke bawaan`}
      className={buttonClass}
    >
      <RotateCcw size={14} />
      Kembalikan ke bawaan
    </button>
  );
}

function PromptField({ id, label, value, fallback, variables, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        <ResetButton
          label={label}
          onClick={() => onChange(fallback)}
          disabled={value === fallback}
        />
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_PROMPT_CHARS}
        rows={10}
        className={`${fieldClass} font-mono leading-relaxed`}
      />
      <p className={`${hintClass} break-words`}>
        Variabel: {variables.map((name) => `{{${name}}}`).join(", ")}
      </p>
      <p className={hintClass}>
        {value.length}/{MAX_PROMPT_CHARS} karakter. Kosong berarti memakai
        bawaan.
      </p>
    </div>
  );
}

function ConfigForm({ user }) {
  const [config, setConfig] = useState(null);
  const [form, setForm] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    callApi(user).then(
      (data) => {
        if (cancelled) return;
        setConfig(data);
        setForm(toForm(data));
      },
      (error) => {
        if (!cancelled) setErrorMsg(error.message);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [user, attempt]);

  const change = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSuccessMsg("");
  };

  const changeFallback = (index, value) =>
    change(
      "fallbackModels",
      form.fallbackModels.map((name, i) => (i === index ? value : name))
    );

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const data = await callApi(user, {
        model: form.model,
        fallbackModels: form.fallbackModels.filter(Boolean),
        chatPrompt: promptToSave(form.chatPrompt, config.defaults.chatPrompt),
        receiptPrompt: promptToSave(
          form.receiptPrompt,
          config.defaults.receiptPrompt
        ),
      });
      setConfig(data);
      setForm(toForm(data));
      setSuccessMsg("Config berhasil disimpan.");
    } catch (error) {
      setErrorMsg(error.message);
    } finally {
      setSaving(false);
    }
  };

  const models = config?.models;
  const unavailable =
    models && form
      ? [form.model, ...form.fallbackModels].filter(
          (name) => name && !models.includes(name)
        )
      : [];
  const updatedAt = config?.updatedAt ? new Date(config.updatedAt) : null;

  return (
    <form
      onSubmit={handleSave}
      className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6"
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Master Config AI
        </h1>
        <p className={`mt-1 ${hintClass}`}>
          Model dan prompt ini berlaku untuk semua pengguna.
        </p>
        {updatedAt && !Number.isNaN(updatedAt.getTime()) && (
          <p className={`mt-1 ${hintClass} break-all`}>
            Terakhir diubah {updatedAt.toLocaleString("id-ID")}
            {config.updatedBy && ` oleh ${config.updatedBy}`}
          </p>
        )}
      </div>

      {!form && !errorMsg && (
        <p className={`flex items-center gap-2 ${hintClass}`}>
          <Spinner size={16} />
          Memuat config...
        </p>
      )}

      {!form && errorMsg && (
        <div className="space-y-3">
          <div role="alert" className={errorClass}>
            {errorMsg}
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setAttempt((n) => n + 1);
            }}
            className={buttonClass}
          >
            Coba lagi
          </button>
        </div>
      )}

      {form && (
        <fieldset disabled={saving} className="space-y-6">
          <section className={cardClass}>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Model
            </h2>

            {!models && (
              <p className={warningClass}>
                Daftar model Google tidak bisa diambil, jadi pilihan model
                dinonaktifkan. Prompt tetap bisa diubah.
              </p>
            )}
            {unavailable.length > 0 && (
              <p className={warningClass}>
                Model tidak tersedia lagi: {unavailable.join(", ")}. Ganti atau
                hapus agar bisa disimpan.
              </p>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="model" className={labelClass}>
                  Model utama
                </label>
                <ResetButton
                  label="model utama"
                  onClick={() => change("model", "")}
                  disabled={!form.model}
                />
              </div>
              <ModelSelect
                id="model"
                value={form.model}
                onChange={(value) => change("model", value)}
                models={models}
                emptyLabel={`Bawaan (${config.defaults.model})`}
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={labelClass}>
                  Model cadangan (maks. {MAX_FALLBACKS})
                </span>
                <ResetButton
                  label="model cadangan"
                  onClick={() => change("fallbackModels", [])}
                  disabled={form.fallbackModels.length === 0}
                />
              </div>

              {form.fallbackModels.length === 0 && (
                <p className={`${hintClass} break-words`}>
                  Bawaan (
                  {config.defaults.fallbackModels.join(", ") || "tidak ada"})
                </p>
              )}

              {form.fallbackModels.map((name, index) => (
                <div key={index} className="flex items-center gap-2">
                  <ModelSelect
                    aria-label={`Model cadangan ${index + 1}`}
                    value={name}
                    onChange={(value) => changeFallback(index, value)}
                    models={models}
                    emptyLabel="Pilih model"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      change(
                        "fallbackModels",
                        form.fallbackModels.filter((_, i) => i !== index)
                      )
                    }
                    aria-label={`Hapus model cadangan ${index + 1}`}
                    className={`${buttonClass} py-3`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  change("fallbackModels", [...form.fallbackModels, ""])
                }
                disabled={
                  !models || form.fallbackModels.length >= MAX_FALLBACKS
                }
                className={buttonClass}
              >
                <Plus size={14} />
                Tambah cadangan
              </button>
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Prompt
            </h2>

            <PromptField
              id="chatPrompt"
              label="Prompt chat"
              value={form.chatPrompt}
              fallback={config.defaults.chatPrompt}
              variables={CHAT_VARS}
              onChange={(value) => change("chatPrompt", value)}
            />

            <PromptField
              id="receiptPrompt"
              label="Prompt scan struk"
              value={form.receiptPrompt}
              fallback={config.defaults.receiptPrompt}
              variables={RECEIPT_VARS}
              onChange={(value) => change("receiptPrompt", value)}
            />

            <div className="space-y-2">
              <p className={labelClass}>Kontrak scan (baca saja)</p>
              <p className={hintClass}>
                Selalu ditempel setelah prompt scan struk.
              </p>
              <p className="rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2]/70 dark:bg-[#0C1210]/60 p-3.5 font-mono text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-words">
                {config.contract}
              </p>
            </div>
          </section>

          {errorMsg && (
            <div role="alert" className={errorClass}>
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              className="rounded-xl border border-[#CFE3D6] dark:border-green-800/60 bg-[#E8F3EC] dark:bg-green-950/60 px-4 py-3 text-sm font-medium text-green-800 dark:text-green-300"
            >
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 hover:bg-green-800 px-6 py-2.5 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Spinner size={16} />
                Menyimpan...
              </>
            ) : (
              "Simpan"
            )}
          </button>
        </fieldset>
      )}

      {!form && (
        <button
          type="submit"
          disabled
          className="w-full sm:w-auto rounded-xl bg-green-700 px-6 py-2.5 text-sm font-semibold text-white opacity-50 cursor-not-allowed"
        >
          Simpan
        </button>
      )}
    </form>
  );
}

export default function AdminConfig({ user }) {
  if (!isSuperuser(user)) return <Navigate to="/home" replace />;
  return (
    <>
      <ConfigForm user={user} />
      <UserWhitelist user={user} />
    </>
  );
}
