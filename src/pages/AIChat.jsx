import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, MessageSquare } from "lucide-react";
import { collection, getDocs, query, where } from "firebase/firestore";

import { db } from "../firebase";
import { calculateCategoryLimits } from "../utils/budget";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

export default function AIChat({ user }) {
  const API_URL = import.meta.env.VITE_AI_API_URL || "http://localhost:3001";

  const isLocal =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [memoryReady, setMemoryReady] = useState(false);
  const [streamMode, setStreamMode] = useState(null); // null | "thinking" | "dots"
  const [liveReasoning, setLiveReasoning] = useState("");
  const [liveContent, setLiveContent] = useState("");
  const [streamProvider, setStreamProvider] = useState(null);

  const initialized = useRef(false);
  const chatEndRef = useRef(null);
  const systemPromptRef = useRef(null);
  const chatContainerRef = useRef(null);
  const shouldAutoScroll = useRef(true);
  const streamProviderRef = useRef(null);
  const streamModelRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleScroll = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    const threshold = 100;
    shouldAutoScroll.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
  };

  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (shouldAutoScroll.current) scrollToBottom();
  }, [messages, liveReasoning, liveContent]);

  const loadUserFinancialContext = async () => {
    const expenseQ = query(
      collection(db, "expense"),
      where("uid", "==", user.uid)
    );
    const incomeQ = query(
      collection(db, "income"),
      where("uid", "==", user.uid)
    );
    const categoryQ = query(
      collection(db, "mastercategory"),
      where("uid", "==", user.uid)
    );

    const [expenseSnap, incomeSnap, categorySnap] = await Promise.all([
      getDocs(expenseQ),
      getDocs(incomeQ),
      getDocs(categoryQ),
    ]);

    const rawExpenses = expenseSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        Date: data.Date?.toDate ? data.Date.toDate() : data.Date,
      };
    });

    const rawCategories = categorySnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));

    const today = todayWIB();
    const categoryLimits = calculateCategoryLimits(
      rawCategories,
      rawExpenses,
      today.getFullYear(),
      today.getMonth()
    ).map((item) => ({
      name: item.name,
      limit: item.limit,
      spentThisMonth: item.spent,
      remainingThisMonth: item.limit > 0 ? item.remaining : null,
      status: item.status,
    }));

    const transactions = [
      ...rawExpenses.map((data) => ({
        title: data.title,
        category: data.category,
        amount: data.amount,
        date: toLocalDateInputValue(data.Date) || "-",
        type: "expense",
      })),
      ...incomeSnap.docs.map((d) => {
        const data = d.data();
        return {
          title: data.title,
          amount: data.amount,
          date: toLocalDateInputValue(data.Date) || "-",
          type: "income",
        };
      }),
    ];

    return { transactions, categories: categoryLimits };
  };

  // --- LOCAL: ambil transaksi & kategori via client SDK, kirim ke Express server ---
  const initLocal = async () => {
    try {
      const token = await user.getIdToken();
      const { transactions, categories } = await loadUserFinancialContext();

      await fetch(API_URL + "/init-ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ transactions, categories }),
      });

      console.log("AI initialized (local)");
    } catch (err) {
      console.log(err);
    }
  };

  // --- DEPLOYED: init via Firestore client SDK ---
  const initDeployed = async () => {
    try {
      const { transactions, categories } = await loadUserFinancialContext();
      const today = todayWIB();
      const currentMonthLabel = today.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });

      const categorySection =
        categories.length > 0
          ? categories
              .map((c) =>
                c.limit > 0
                  ? `- ${c.name}: limit Rp${c.limit}, terpakai (${currentMonthLabel}) Rp${c.spentThisMonth}, sisa Rp${c.remainingThisMonth} (status: ${c.status})`
                  : `- ${c.name}: tanpa limit bulanan, terpakai (${currentMonthLabel}) Rp${c.spentThisMonth}`
              )
              .join("\n")
          : "- Belum ada kategori.";

      systemPromptRef.current = `Kamu adalah Asisten AI Keuangan pribadi untuk aplikasi FinDash. Jawab dalam Bahasa Indonesia yang jelas, ringkas, dan profesional.

Ringkasan Pos & Limit Kategori (${currentMonthLabel}):
${categorySection}

Data Transaksi Pengguna:
${transactions
  .map((t) => {
    let line = `- ${t.title} (${t.type || "expense"})`;
    if (t.category) line += `\n  kategori: ${t.category}`;
    line += `\n  nominal: Rp${t.amount}\n  tanggal: ${t.date}`;
    return line;
  })
  .join("\n\n")}

Gunakan data transaksi dan limit kategori di atas untuk menjawab seluruh pertanyaan pengguna secara akurat.`;

      setMemoryReady(true);
      console.log("AI initialized (deployed)");
    } catch (err) {
      console.log(err);
    }
  };

  // --- INIT ---
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    if (isLocal) {
      setTimeout(() => initLocal());
    } else {
      setTimeout(() => initDeployed());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- ASK AI (streaming) ---
  const askAI = async () => {
    if (!question.trim() || loading) return;
    if (!isLocal && !memoryReady) return;

    const userQuestion = question.trim();
    setQuestion("");
    setStreamMode(null);
    setLiveReasoning("");
    setLiveContent("");
    setStreamProvider(null);

    setMessages((prev) => [...prev, { role: "user", content: userQuestion }]);
    setLoading(true);
    streamProviderRef.current = null;
    streamModelRef.current = null;

    let finalAnswer = "";
    let localReasoning = "";
    let mode = null; // null | "thinking" | "dots"

    const streamUrl = isLocal ? API_URL + "/ask-ai" : "/api/ask";

    const buildBody = () => {
      if (isLocal) {
        return { question: userQuestion };
      }
      return {
        messages: [
          { role: "system", content: systemPromptRef.current },
          ...messages,
          { role: "user", content: userQuestion },
        ],
      };
    };

    const buildHeaders = async () => {
      const headers = { "Content-Type": "application/json" };
      if (isLocal) {
        const token = await user.getIdToken();
        headers["Authorization"] = `Bearer ${token}`;
      }
      return headers;
    };

    try {
      const res = await fetch(streamUrl, {
        method: "POST",
        headers: await buildHeaders(),
        body: JSON.stringify(buildBody()),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const processLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data: ")) return;
        const payload = trimmed.slice(6);
        try {
          const data = JSON.parse(payload);

          if (data.type === "provider") {
            streamProviderRef.current = data.name;
            streamModelRef.current = data.model;
            setStreamProvider(data.name);
          } else if (data.type === "provider-fallback") {
            setMessages((prev) => [
              ...prev,
              {
                role: "system",
                content: `${data.error} - beralih ke mode cadangan`,
              },
            ]);
          } else if (data.type === "reasoning") {
            if (!mode) {
              mode = "thinking";
              setStreamMode("thinking");
            }
            localReasoning += data.text;
            setLiveReasoning((prev) => prev + data.text);
          } else if (data.type === "content") {
            if (!mode) {
              mode = "dots";
              setStreamMode("dots");
            }
            if (mode === "thinking") {
              setLiveContent((prev) => prev + data.text);
            }
            finalAnswer += data.text;
          } else if (data.type === "done") {
            finalAnswer =
              data.content || data.reasoning || localReasoning || finalAnswer;
          }
        } catch {
          /* skip malformed JSON */
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          processLine(line);
        }
      }

      if (buffer.trim()) processLine(buffer);

      if (!finalAnswer) finalAnswer = "";

      const isReasoningOnly = !!(
        localReasoning &&
        finalAnswer &&
        localReasoning === finalAnswer
      );

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: isReasoningOnly ? "" : finalAnswer,
          reasoning: localReasoning || null,
          provider: streamProviderRef.current,
          model: streamModelRef.current,
        },
      ]);
    } catch (err) {
      console.log(err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Maaf, terjadi kesalahan: " + err.message,
        },
      ]);
    } finally {
      setLoading(false);
      setStreamMode(null);
      setLiveReasoning("");
      setLiveContent("");
    }
  };

  return (
    <>
      <style>{`
        :root {
          --md-code-bg: #f1f5f9;
          --md-pre-bg: #141d1a;
          --md-pre-text: #e2e8f0;
          --md-table-border: #e4e6e1;
          --md-th-bg: #f7f6f2;
          --md-blockquote-border: #cfe3d6;
          --md-blockquote-text: #475569;
          --md-link: #15803d;
          --md-hr: #e4e6e1;
        }
        .dark {
          --md-code-bg: #1b2622;
          --md-pre-bg: #0c1210;
          --md-pre-text: #e2e8f0;
          --md-table-border: #263530;
          --md-th-bg: #1b2622;
          --md-blockquote-border: #263530;
          --md-blockquote-text: #94a3b8;
          --md-link: #4ade80;
          --md-hr: #263530;
        }
        .markdown h1, .markdown h2, .markdown h3 { font-weight: 600; margin-top: 0.5em; margin-bottom: 0.25em; }
        .markdown h1 { font-size: 1.25rem; }
        .markdown h2 { font-size: 1.1rem; }
        .markdown h3 { font-size: 1rem; }
        .markdown p { margin-bottom: 0.5em; }
        .markdown p:last-child { margin-bottom: 0; }
        .markdown ul, .markdown ol { padding-left: 1.25em; margin-bottom: 0.5em; }
        .markdown li { margin-bottom: 0.25em; }
        .markdown code { background: var(--md-code-bg); padding: 0.125em 0.375em; border-radius: 4px; font-size: 0.875em; }
        .markdown pre { background: var(--md-pre-bg); color: var(--md-pre-text); padding: 0.75em; border-radius: 8px; overflow-x: auto; margin-bottom: 0.5em; }
        .markdown pre code { background: none; padding: 0; color: inherit; }
        .markdown table { display: block; width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border-collapse: collapse; margin-bottom: 0.5em; }
        .markdown thead, .markdown tbody { white-space: nowrap; }
        .markdown th, .markdown td { border: 1px solid var(--md-table-border); padding: 0.375em 0.5em; text-align: left; font-size: 0.875em; }
        .markdown th { background: var(--md-th-bg); font-weight: 600; }
        .markdown blockquote { border-left: 3px solid var(--md-blockquote-border); padding-left: 0.75em; color: var(--md-blockquote-text); margin-bottom: 0.5em; }
        .markdown a { color: var(--md-link); text-decoration: underline; }
        .markdown hr { margin: 0.75em 0; border-color: var(--md-hr); }
        .markdown strong { font-weight: 600; }
      `}</style>

      <div className="mx-auto flex h-[calc(100dvh-8.5rem)] md:h-[calc(100dvh-10rem)] min-h-[420px] max-w-4xl flex-col px-3 py-3 md:px-6 md:py-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 md:text-2xl">
              Asisten AI Keuangan
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tanyakan tentang riwayat transaksi, arus kas, dan sisa limit
              kategori Anda.
            </p>
          </div>
        </div>

        <div
          ref={chatContainerRef}
          className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-3 md:p-5"
        >
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 px-2">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#CFE3D6] dark:border-green-800/60 bg-[#E8F3EC] dark:bg-green-950/60 text-green-700 dark:text-green-400">
                <MessageSquare className="h-7 w-7" />
              </div>
              <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                Tanyakan sesuatu tentang keuangan dan limit kategorimu
              </p>
              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {[
                  "Total pengeluaranku bulan ini?",
                  "Berapa rata-rata pemasukan per bulan?",
                  "Kategori pengeluaran terbesarku?",
                  "Kategori mana yang hampir habis limitnya bulan ini?",
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQuestion(s)}
                    className="rounded-full border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#0C1210] px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition hover:border-green-600 hover:text-green-700 dark:hover:border-green-500 dark:hover:text-green-400"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, index) =>
              msg.role === "system" ? (
                <div key={index} className="flex justify-start">
                  <div className="max-w-[90%] rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300 md:max-w-[80%]">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div
                  key={index}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`markdown rounded-2xl px-4 py-3 ${
                      msg.role === "user"
                        ? "max-w-[80%] bg-green-700 text-white md:max-w-[70%]"
                        : "max-w-[90%] border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#1B2622] text-slate-800 dark:text-slate-200 md:max-w-[80%]"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {msg.content}
                      </p>
                    ) : (
                      <>
                        {msg.reasoning && (
                          <details className="mb-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-2.5">
                            <summary className="cursor-pointer text-xs font-semibold text-slate-500 dark:text-slate-400 select-none">
                              Proses Berpikir
                            </summary>
                            <div className="mt-2 text-sm italic text-slate-600 dark:text-slate-400">
                              <Markdown remarkPlugins={[remarkGfm]}>
                                {msg.reasoning}
                              </Markdown>
                            </div>
                          </details>
                        )}
                        <Markdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </Markdown>
                        {msg.provider && (
                          <div className="mt-1.5 text-right text-[10px] text-slate-400 dark:text-slate-500">
                            Dijawab oleh {msg.model || msg.provider}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )
            )
          )}

          {loading && streamMode !== "thinking" && (
            <div className="flex justify-start">
              <div className="max-w-[90%] rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#1B2622] px-4 py-3 md:max-w-[80%]">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 animate-bounce rounded-full bg-green-600 dark:bg-green-400"
                    style={{ animationDelay: "0ms" }}
                  ></span>
                  <span
                    className="h-2 w-2 animate-bounce rounded-full bg-green-600 dark:bg-green-400"
                    style={{ animationDelay: "150ms" }}
                  ></span>
                  <span
                    className="h-2 w-2 animate-bounce rounded-full bg-green-600 dark:bg-green-400"
                    style={{ animationDelay: "300ms" }}
                  ></span>
                  {streamProvider && (
                    <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">
                      {streamProvider}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {loading && streamMode === "thinking" && (
            <div className="flex justify-start">
              <div className="max-w-[90%] rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-[#F7F6F2] dark:bg-[#1B2622] px-4 py-3 md:max-w-[80%]">
                {liveReasoning && (
                  <details
                    open
                    className="mb-2 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-2.5"
                  >
                    <summary className="cursor-pointer text-xs font-semibold text-slate-500 dark:text-slate-400 select-none">
                      Proses Berpikir
                    </summary>
                    <div className="mt-2 text-sm italic text-slate-600 dark:text-slate-400">
                      <Markdown remarkPlugins={[remarkGfm]}>
                        {liveReasoning}
                      </Markdown>
                    </div>
                  </details>
                )}
                {liveContent && (
                  <div className="markdown text-slate-800 dark:text-slate-200">
                    <Markdown remarkPlugins={[remarkGfm]}>
                      {liveContent}
                    </Markdown>
                  </div>
                )}
                {!liveReasoning && !liveContent && (
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    Sedang berpikir...
                  </span>
                )}
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        <div className="mt-3 flex items-center gap-2 md:gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && askAI()}
            placeholder="Tulis pertanyaan tentang keuanganmu..."
            className="flex-1 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/30 md:p-3.5 md:text-base"
            disabled={loading || (!isLocal && !memoryReady)}
          />

          <button
            type="button"
            onClick={askAI}
            disabled={
              loading || !question.trim() || (!isLocal && !memoryReady)
            }
            aria-label="Kirim pertanyaan"
            className="rounded-xl bg-green-700 hover:bg-green-800 p-3 text-white transition disabled:opacity-50 disabled:cursor-not-allowed md:p-3.5"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </>
  );
}
