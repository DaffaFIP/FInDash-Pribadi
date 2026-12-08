import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, MessageSquare } from "lucide-react";
import { useFirestore } from "../context/FirestoreContext";
import { runAiTool } from "../utils/aiTools";
import { todayWIB, toLocalDateInputValue } from "../utils/time";

export default function AIChat({ user }) {
  const firestore = useFirestore();
  const dataReady =
    !!firestore &&
    !firestore.expense.loading &&
    !firestore.income.loading &&
    !firestore.mastercategory.loading;

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [streamMode, setStreamMode] = useState(null); // null | "thinking" | "dots"
  const [liveReasoning, setLiveReasoning] = useState("");
  const [liveContent, setLiveContent] = useState("");

  const chatEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const shouldAutoScroll = useRef(true);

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

  const loadUserFinancialContext = () => ({
    expenses: (firestore?.expense.data || []).filter((item) => !item._pending),
    incomes: (firestore?.income.data || []).filter((item) => !item._pending),
    categories: (firestore?.mastercategory.data || []).filter((item) => !item._pending),
  });

  const buildSystemPrompt = (data) => {
    const today = toLocalDateInputValue(todayWIB());
    const dates = [...data.expenses, ...data.incomes].map((item) => toLocalDateInputValue(item.Date)).filter(Boolean).sort();
    const total = (items) => items.filter((item) => toLocalDateInputValue(item.Date).startsWith(today.slice(0, 7))).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    return `Kamu adalah Asisten AI Keuangan pribadi untuk aplikasi FinDash. Jawab dalam Bahasa Indonesia yang jelas, ringkas, dan profesional.
Tanggal hari ini (WIB): ${today}. Kategori: ${data.categories.map((item) => item.name).join(", ") || "belum ada"}.
Rentang data: ${dates.length ? `${dates[0]} sampai ${dates[dates.length - 1]}` : "belum ada"}.
Jumlah transaksi: ${data.expenses.length} pengeluaran dan ${data.incomes.length} pemasukan.
Bulan ini: pemasukan Rp${total(data.incomes)}, pengeluaran Rp${total(data.expenses)}.
Gunakan tool untuk memperoleh rincian transaksi, ringkasan, atau limit kategori yang diperlukan agar jawaban akurat.`;
  };

  // --- ASK AI (streaming) ---
  const askAI = async () => {
    if (!question.trim() || loading) return;
    if (!dataReady) return;

    const userQuestion = question.trim();
    setQuestion("");
    setStreamMode(null);
    setLiveReasoning("");
    setLiveContent("");

    setMessages((prev) => [...prev, { role: "user", content: userQuestion }]);
    setLoading(true);

    let finalAnswer = "";
    let localReasoning = "";
    let mode = null; // null | "thinking" | "dots"
    let usedModel = null;

    const financialData = loadUserFinancialContext();
    const requestMessages = [
      { role: "system", content: buildSystemPrompt(financialData) },
      ...messages.filter((message) => message.role === "user" || message.role === "assistant").slice(-19).map(({ role, content }) => ({ role, content })),
      { role: "user", content: userQuestion },
    ];

    try {
      const token = await user.getIdToken();
      let completed = false;
      for (let round = 0; round < 5; round++) {
      mode = null;
      let calls = null;
      finalAnswer = "";
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ messages: requestMessages }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      if (!(res.headers.get("content-type") || "").includes("text/event-stream")) {
        throw new Error("Endpoint AI (/api/ask) tidak tersedia atau tidak merespons dengan benar.");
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

          if (data.type === "tool_calls") {
            calls = data.calls;
            if (data.model) usedModel = data.model;
          } else if (data.type === "reasoning") {
            setSearching(false);
            if (!mode) {
              mode = "thinking";
              setStreamMode("thinking");
            }
            localReasoning += data.text;
            setLiveReasoning((prev) => prev + data.text);
          } else if (data.type === "content") {
            setSearching(false);
            if (!mode) {
              mode = "dots";
              setStreamMode("dots");
            }
            if (mode === "thinking") {
              setLiveContent((prev) => prev + data.text);
            }
            finalAnswer += data.text;
          } else if (data.type === "provider") {
            if (data.model) usedModel = data.model;
          } else if (data.type === "done") {
            if (data.model) usedModel = data.model;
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

      if (calls?.length) {
        if (round === 4) throw new Error("Batas pencarian data tercapai. Silakan coba pertanyaan yang lebih spesifik.");
        setSearching(true);
        setStreamMode(null);
        setLiveContent("");
        requestMessages.push({ role: "assistant", content: null, tool_calls: calls });
        for (const call of calls) {
          let result;
          try {
            result = runAiTool(call.function?.name, JSON.parse(call.function?.arguments || "{}"), financialData);
          } catch {
            result = { error: "Argumen tool tidak valid" };
          }
          requestMessages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
        }
        continue;
      }
      completed = true;
      break;
      }
      if (!completed) throw new Error("Batas pencarian data tercapai.");

      if (!finalAnswer && !localReasoning) finalAnswer = "Maaf, AI tidak mengembalikan jawaban. Coba lagi.";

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
          model: usedModel,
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
      setSearching(false);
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
              Tanyakan riwayat transaksi, arus kas, dan sisa limit kategori.
            </p>
          </div>
        </div>

        <div
          ref={chatContainerRef}
          className={`min-h-0 flex-1 rounded-2xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-3 md:p-5 ${
            messages.length === 0
              ? "flex flex-col overflow-y-hidden"
              : "space-y-4 overflow-y-auto"
          }`}
        >
          {messages.length === 0 ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-2">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#CFE3D6] dark:border-green-800/60 bg-[#E8F3EC] dark:bg-green-950/60 text-green-700 dark:text-green-400">
                <MessageSquare className="h-7 w-7" />
              </div>
              <div className="flex max-w-xl flex-wrap justify-center gap-2">
                {[
                  "Total pengeluaran bulan ini?",
                  "Rata-rata pemasukan per bulan?",
                  "Kategori pengeluaran terbesar?",
                  "Kategori yang hampir habis limit?",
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
                        {msg.model && (
                          <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                            Dijawab oleh {msg.model}
                          </p>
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
                {searching ? <span className="text-sm text-slate-500 dark:text-slate-400">Mencari data...</span> : <div className="flex items-center gap-1.5">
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
                </div>}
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

          {messages.length > 0 && <div ref={chatEndRef} />}
        </div>

        <div className="mt-3 flex items-center gap-2 md:gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && askAI()}
            placeholder="Tulis pertanyaan keuangan..."
            className="flex-1 rounded-xl border border-[#E4E6E1] dark:border-[#263530] bg-white dark:bg-[#141D1A] p-3 text-sm text-slate-900 dark:text-slate-100 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-600/30 md:p-3.5 md:text-base"
            disabled={loading || !dataReady}
          />

          <button
            type="button"
            onClick={askAI}
            disabled={
              loading || !question.trim() || !dataReady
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
