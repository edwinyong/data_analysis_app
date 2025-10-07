import { useEffect, useRef, useState } from "react";
import type { ChatWidgetProps, Message } from "./types";
import { sendMessage } from "./api";

function looksLikeHTML(s: string) {
  return typeof s === "string" && /<\/?[a-z][\s\S]*>/i.test(s);
}
function sanitizeHTML(html: string) { return html; }

function timeAgo(date: Date) {
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m > 1 ? "s" : ""} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return date.toLocaleDateString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looksLikeAnalysisDetail(detail: unknown): boolean {
  if (!isRecord(detail)) return false;

  if (Array.isArray(detail.tables) || Array.isArray(detail.charts)) return true;

  const report = detail.report;
  if (isRecord(report)) {
    return Array.isArray(report.tables) || Array.isArray(report.charts);
  }

  return false;
}

function getPayloadCandidate(source: unknown): unknown {
  if (!isRecord(source)) return undefined;

  const payload = source.payload;
  if (payload != null) {
    return payload;
  }

  const output = source.output;
  if (output == null) {
    return undefined;
  }

  if (isRecord(output)) {
    const outputPayload = output.payload;
    if (outputPayload != null) {
      return outputPayload;
    }
  }

  return output;
}

type Msg = Message & { html?: string; timestamp?: Date };

/** Extracts a reasonable "reply" string to show in the chat bubble */
function extractReply(data: unknown): string {
  if (data == null) return "";
  if (typeof data === "string") return data;
  if (Array.isArray(data)) {
    const [first] = data;
    if (typeof first === "string") return first;
    if (isRecord(first) && typeof first.reply === "string") return first.reply;
  }
  if (isRecord(data)) {
    if (typeof data.reply === "string") return data.reply;
    if (typeof data.text === "string") return data.text;
  }
  try { return JSON.stringify(data, null, 2); } catch { return String(data); }
}

/** Dispatches the browser event your DataAnalysisPage is listening for */
function maybeDispatchAnalysisPayload(raw: unknown) {
  const detail = Array.isArray(raw) ? raw[0] : raw;

  if (looksLikeAnalysisDetail(detail)) {
    window.dispatchEvent(new CustomEvent("data-analysis:payload", { detail: raw }));
    return;
  }

  const candidate =
    getPayloadCandidate(raw) ??
    (Array.isArray(raw) ? getPayloadCandidate(raw[0]) : undefined);

  if (candidate && typeof candidate === "object") {
    window.dispatchEvent(new CustomEvent("data-analysis:payload", { detail: candidate }));
  }
}

type Props = ChatWidgetProps & {
  /** Optional alternate endpoint for file uploads */
  fileEndpoint?: string;
  /** Extra headers for both text and file requests */
  headers?: Record<string, string>;
  /** Extra multipart fields when uploading via default sendFile */
  fileFields?: Record<string, unknown>;
};

export default function ChatWidget({
  endpoint,
  title = "Assistant",
  subtitle = "How can I help?",
  sessionId,
  headers,
}: Props) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { who: "bot", text: "Hi! Ask me about your data. I can validate, summarize, and chart it.", timestamp: new Date() },
  ]);
  // prevent text+file from running at the same time
  const [busy, setBusy] = useState<"idle" | "text" | "file">("idle");

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages, waiting, open]);

  async function onSendText(text: string, sid?: string) {
    if (!text || !endpoint) return;
    if (busy !== "idle") return;
    setBusy("text");
    setMessages(prev => [...prev, { who: "user", text, timestamp: new Date() }]);
    setWaiting(true);
    try {
      const data = await sendMessage(endpoint, sid, text, { headers, timeoutMs: 10 * 60 * 1000 });
      const reply = extractReply(data);
      // Dispatch analysis payload for DataAnalysisPage
      maybeDispatchAnalysisPayload(data);
      if (looksLikeHTML(reply)) {
        setMessages(prev => [...prev, { who: "bot", text: "", html: sanitizeHTML(reply), timestamp: new Date() }]);
      } else {
        setMessages(prev => [...prev, { who: "bot", text: reply, timestamp: new Date() }]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessages(prev => [...prev, {
        who: "bot",
        text: `Send failed: ${msg}. If this reads "TypeError: Failed to fetch", check CORS/HTTPS.`,
        timestamp: new Date()
      }]);
    } finally {
      setWaiting(false);
      setBusy("idle");
    }
  }

  async function onSend() {
    const text = input.trim();
    if (!text) return;
    if (busy !== "idle") return;
    setInput("");
    await onSendText(text, sessionId);
  }

  return (
    <>
      <style>{`
        @keyframes dotPulse { 0%, 80%, 100% { transform: translateY(0); opacity:.5 } 40% { transform: translateY(-4px); opacity:1 } }
      `}</style>

      {!open && (
        <button
          className="fixed bottom-6 right-6 h-12 w-12 rounded-full text-white shadow-xl bg-gradient-to-br from-indigo-500 to-blue-600 grid place-items-center active:scale-95 transition-transform"
          onClick={() => setOpen(true)}
          aria-label="Open chat"
        >
          <svg className="opacity-95" viewBox="0 0 24 24" width="22" height="22">
            <path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h9A3.5 3.5 0 0 1 20 5.5v6A3.5 3.5 0 0 1 16.5 15H11l-4.8 3.2A.8.8 0 0 1 5 17.6V15A3.5 3.5 0 0 1 4 11.5v-6Z" fill="currentColor"/>
          </svg>
        </button>
      )}

      {open && (
        <section
          className={`fixed bottom-0 right-6 w-[440px] max-w-[94vw] h-[80vh] max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-700`}
          role="dialog"
          aria-label="Chat widget"
        >
          {/* Header */}
          <header className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-xl">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/10">
              <svg width="20" height="20" viewBox="0 0 24 24" className="opacity-95" fill="#fff">
                <path d="M21.928 11.607c-.202-.488-.635-.605-.928-.633V8c0-1.103-.897-2-2-2h-6V4.61c.305-.274.5-.668.5-1.11a1.5 1.5 0 0 0-3 0c0 .442.195.836.5 1.11V6H5c-1.103 0-2 .897-2 2v2.997l-.082 .006A1 1 0 0 0 1.99 12v2a1 1 0 0 0 1 1H3v5c0 1.103 .897 2 2 2h14c1.103 0 2 -.897 2 -2v-5a1 1 0 0 0 1 -1v-1.938a1.006 1.006 0 0 0 -.072 -.455zM5 20V8h14l.001 3.996L19 12v2l.001 .005.001 5.995H5z"/>
              </svg>
            </div>
            <div className="mr-auto">
              <div className="text-sm font-bold leading-tight">{title}</div>
              <div className="text-[0.65rem] opacity-90 -mt-0.5">{subtitle}</div>
            </div>
            <button className="text-white/90 hover:bg-white/10 rounded-md px-2 py-1" onClick={() => setOpen(false)} aria-label="Close">✕</button>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 bg-slate-50/70 dark:bg-slate-900/50" ref={bodyRef}>
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col gap-1 my-2 ${m.who === "user" ? "items-end" : "items-start"}`}>
                {m.html ? (
                  <div
                    className={`${m.who === "user" ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white" : "bg-indigo-50 text-slate-900 border border-indigo-100 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"} text-[0.65rem] max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow`}
                    dangerouslySetInnerHTML={{ __html: m.html }}
                  />
                ) : (
                  <div
                    className={`${m.who === "user" ? "bg-gradient-to-br from-indigo-500 to-blue-600 text-white" : "bg-indigo-50 text-slate-900 border border-indigo-100 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-700"} text-[0.65rem] max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow`}
                  >
                    {m.text}
                  </div>
                )}
                {m.timestamp && (
                  <div className={`text-[10px] ${m.who === "user" ? "text-right pr-1" : "text-left pl-1"} text-slate-500 dark:text-slate-400`}>
                    {timeAgo(m.timestamp)}
                  </div>
                )}
              </div>
            ))}
            {waiting && (
              <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 text-sm ml-1">
                <span className="inline-block w-2 h-2 rounded-full bg-current" style={{ animation: "dotPulse 1.2s infinite ease-in-out both", animationDelay: "0s" }} />
                <span className="inline-block w-2 h-2 rounded-full bg-current" style={{ animation: "dotPulse 1.2s infinite ease-in-out both", animationDelay: ".15s" }} />
                <span className="inline-block w-2 h-2 rounded-full bg-current" style={{ animation: "dotPulse 1.2s infinite ease-in-out both", animationDelay: ".30s" }} />
              </div>
            )}
          </div>

          {/* Input row */}
          <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onSend(); } }}
              placeholder='Type a question (e.g., "top categories by revenue?")'
              className="flex-1 rounded-xl border px-3 py-2 text-[14px] outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 bg-white text-slate-900 placeholder-slate-400 border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500 dark:border-slate-600"
              disabled={busy === "file"}
            />

            {/* Upload button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload file"
              title="Upload CSV/XLSX/XLS"
              className="rounded-full h-9 w-9 grid place-items-center bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 disabled:opacity-60"
              disabled={busy !== "idle"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M16.5 6.5l-7.78 7.78a3 3 0 1 0 4.24 4.24L19 12.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M8 13l6.5-6.5a3 3 0 0 1 4.24 4.24L11 18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              disabled={busy !== "idle"}
            />

            {/* Send button */}
            <button
              onClick={onSend}
              aria-label="Send message"
              className="rounded-full h-9 w-9 grid place-items-center bg-blue-600 text-white shadow hover:bg-blue-700 disabled:opacity-60"
              disabled={!input.trim() || busy !== "idle"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l17-8-8 17-1-7-8-2z" fill="currentColor"/></svg>
            </button>
          </div>
        </section>
      )}
    </>
  );
}
