import { useEffect, useState, useCallback } from "react";
import { LineChart, BarChart, ScatterChart, HistogramChart, StackedBarChart, GroupedBarChart, 
  MultiLineChart, AreaChart, PieChart, DoughnutChart, RadarChart, BubbleChart, HorizontalBarChart } from "../components/charts/ChartJSCharts";
import ChatWidget from "../components/chat/ChatWidget";
import type { Payload } from "../components/chat/types";
import { normalizeFromAI } from "../utils/normalizeFromAI";

function clsx(...xs: Array<string | false | null | undefined>): string {
  return xs.filter(Boolean).join(" ");
}

function QBadge({ label, score }: { label: "good" | "bad"; score: number }) {
  const tone =
    label === "good"
      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:ring-emerald-800/50"
      : "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-900/20 dark:text-rose-300 dark:ring-rose-800/50";
  return (
    <div
      className={clsx(
        "inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold",
        tone
      )}
      title={`Quality score ${score}/100`}
    >
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-current" />
      <span>{label.toUpperCase()}</span>
      <span className="opacity-70">({score})</span>
    </div>
  );
}

function ThemeToggle({ mode, onChange }: { mode: "light" | "dark"; onChange: (m: "light" | "dark") => void }) {
  const onDomChange = useCallback(() => {
    const light = document.getElementById("theme-light") as HTMLInputElement | null;
    const dark = document.getElementById("theme-dark") as HTMLInputElement | null;
    if (light?.checked) onChange("light");
    else if (dark?.checked) onChange("dark");
  }, [onChange]);

  useEffect(() => {
    const light = document.getElementById("theme-light") as HTMLInputElement | null;
    const dark = document.getElementById("theme-dark") as HTMLInputElement | null;

    light?.addEventListener("change", onDomChange);
    dark?.addEventListener("change", onDomChange);
    light?.addEventListener("click", onDomChange);
    dark?.addEventListener("click", onDomChange);

    return () => {
      light?.removeEventListener("change", onDomChange);
      dark?.removeEventListener("change", onDomChange);
      light?.removeEventListener("click", onDomChange);
      dark?.removeEventListener("click", onDomChange);
    };
  }, [onDomChange]);

  return (
    <div className="relative inline-flex p-1 rounded-full bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
      <div
        className={clsx(
          "absolute inset-y-1 w-[calc(50%-0.50rem)] rounded-full bg-white shadow-sm border border-slate-200 transition-transform duration-300 ease-out",
          "dark:bg-slate-700 dark:border-slate-600",
          mode === "light" ? "translate-x-0" : "translate-x-[calc(100%+0.5rem)]"
        )}
        aria-hidden
      />
      <label
        htmlFor="theme-light"
        className="relative z-10 px-3 py-1 text-xs font-medium cursor-pointer select-none text-slate-700 dark:text-slate-200"
      >
        <input
          id="theme-light"
          type="radio"
          name="theme"
          value="light"
          className="sr-only"
          checked={mode === "light"}
          onChange={() => onChange("light")}
        />
        Light
      </label>
      <label
        htmlFor="theme-dark"
        className="relative z-10 px-3 py-1 text-xs font-medium cursor-pointer select-none text-slate-700 dark:text-slate-200"
      >
        <input
          id="theme-dark"
          type="radio"
          name="theme"
          value="dark"
          className="sr-only"
          checked={mode === "dark"}
          onChange={() => onChange("dark")}
        />
        Dark
      </label>
    </div>
  );
}

function useSessionId(): string {
  const [sid, setSid] = useState<string>("");
  useEffect(() => {
    const key = "sessionId";
    let v = localStorage.getItem(key) || "";
    if (!v) {
      const randomUuid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : undefined;
      v =
        randomUuid ??
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(key, v);
    }
    setSid(v);
  }, []);
  return sid;
}

function EmptyState() {
  return (
    <div className="border border-dashed rounded-xl p-10 text-center bg-white/50 dark:bg-slate-900/40 border-slate-300 dark:border-slate-700">
      <div className="mx-auto w-12 h-12 rounded-full grid place-items-center bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z" />
        </svg>
      </div>
      <h3 className="mt-3 font-semibold text-slate-900 dark:text-slate-100">
        Waiting for analysis
      </h3>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Ask the assistant to analyze your dataset. This page updates automatically
        when the webhook payload arrives.
      </p>
    </div>
  );
}

export default function DataAnalysisPage() {
  const [payload, setPayload] = useState<Payload | null>(null);

  const [mode, setMode] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    const htmlEl = document.documentElement;
    if (mode === "dark") htmlEl.classList.add("dark");
    else htmlEl.classList.remove("dark");
    localStorage.setItem("theme", mode);
  }, [mode]);

  const sessionId = useSessionId();

  // Listen for AI analysis payloads
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      const normalized = normalizeFromAI(detail);
      console.log("Normalized Payload:", normalized);
      setPayload(normalized);
    };
    window.addEventListener("data-analysis:payload", handler);
    return () => window.removeEventListener("data-analysis:payload", handler);
  }, []);

  return (
    <div className={mode === "dark" ? "dark" : ""}>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Top bar */}
        <header className="sticky top-0 z-30 backdrop-blur bg-white/70 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-4">
            <div className="flex items-center gap-3">
              <img
                src="./src/assets/tdgLogoBlue.webp"
                alt="TDG Logo"
                className="w-30 h-10"
              />
              <div>
                <h1 className="text-base sm:text-lg font-semibold leading-tight">
                  Data Analysis
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auto-updated from assistant webhook
                </p>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-3">
              {payload && (
                <QBadge label={payload.quality.label} score={payload.quality.score} />
              )}
              <ThemeToggle mode={mode} onChange={setMode} />
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {!payload ? (
            <EmptyState />
          ) : (
            <>
              {/* Overview + Insights */}
              <section className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <h3 className="font-semibold">Overview</h3>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">
                    {payload.summary}
                  </p>
                  <ul className="flex flex-wrap gap-5 list-none pl-0 mt-3 text-sm">
                    <li>
                      <span className="text-slate-500 dark:text-slate-400">Rows:</span>{" "}
                      {payload.dataset.rows}
                    </li>
                    <li>
                      <span className="text-slate-500 dark:text-slate-400">Columns:</span>{" "}
                      {payload.dataset.cols}
                    </li>
                    <li>
                      <span className="text-slate-500 dark:text-slate-400">Duplicate:</span>{" "}
                      {(payload.dataset.duplicate_rate * 100).toFixed(2)}%
                    </li>
                  </ul>
                  {!!payload.quality?.reasons?.length && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {payload.quality.reasons.map((r, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 rounded-full text-sm bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <h3 className="font-semibold">Insights</h3>
                  <ul className="space-y-3 mt-3">
                    {payload.insights.map((it, i) => (
                      <li
                        key={i}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/50 dark:bg-slate-800/40"
                      >
                        <div className="font-medium">{it.title}</div>
                        <div className="text-slate-700 dark:text-slate-300 text-sm">
                          {it.text}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Columns */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                <h3 className="font-semibold mb-3">Columns</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Column
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Type
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Missing
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Unique
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Outliers
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.dataset.columns_info.map((c) => (
                        <tr
                          key={c.name}
                          className="border-b last:border-0 border-slate-100 dark:border-slate-800/60"
                        >
                          <td className="px-3 py-2">{c.name}</td>
                          <td className="px-3 py-2">{c.dtype}</td>
                          <td className="px-3 py-2">
                            {(c.missing_rate * 100).toFixed(2)}%
                          </td>
                          <td className="px-3 py-2">{c.unique}</td>
                          <td className="px-3 py-2">{c.outliers}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Charts */}
              {payload.charts?.length ? (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <h3 className="font-semibold mb-4">Charts</h3>
                  <div className="grid lg:grid-cols-2 gap-4">
                    {payload.charts.map((ch) => {
                      if (ch.type === "line") return <LineChart key={ch.id} spec={ch} />;
                      if (ch.type === "bar") return <BarChart key={ch.id} spec={ch} />;
                      if (ch.type === "scatter") return <ScatterChart key={ch.id} spec={ch} />;
                      if (ch.type === "histogram") return <HistogramChart key={ch.id} spec={ch} />;
                      if (ch.type === "stacked_bar") return <StackedBarChart key={ch.id} spec={ch} />;
                      if (ch.type === "grouped_bar") return <GroupedBarChart key={ch.id} spec={ch} />;
                      if (ch.type === "multi_line") return <MultiLineChart key={ch.id} spec={ch} />;
                      if (ch.type === "area") return <AreaChart key={ch.id} spec={ch} />;
                      if (ch.type === "pie") return <PieChart key={ch.id} spec={ch} />;
                      if (ch.type === "doughnut") return <DoughnutChart key={ch.id} spec={ch} />;
                      if (ch.type === "radar") return <RadarChart key={ch.id} spec={ch} />;
                      if (ch.type === "bubble") return <BubbleChart key={ch.id} spec={ch} />;
                      if (ch.type === "horizontal_bar") return <HorizontalBarChart key={ch.id} spec={ch} />;
                      return null;
                    })}
                  </div>
                </section>
              ) : null}

              {/* Tables */}
              {payload.tables?.length ? (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <h3 className="font-semibold mb-3">Tables</h3>
                  {payload.tables.map((t) => (
                    <div
                      key={t.id}
                      className="overflow-x-auto mb-4 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div className="px-3 py-2 font-medium border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50">
                        {t.id}
                      </div>
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800">
                            {t.columns.map((h) => (
                              <th
                                key={h}
                                className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {t.rows.map((r, i) => (
                            <tr
                              key={i}
                              className="border-b last:border-0 border-slate-100 dark:border-slate-800/60"
                            >
                              {r.map((v, j) => (
                                <td key={j} className="px-3 py-2">
                                  {String(v)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </section>
              ) : null}

              {/* Recommendations */}
              {payload.recommendations?.length ? (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <h3 className="font-semibold">Recommendations</h3>
                  <ul className="list-disc pl-6 mt-2 space-y-1 text-slate-800 dark:text-slate-300">
                    {payload.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </main>

        {/* Floating ChatWidget */}
        {sessionId && (
          <div className="fixed right-4 bottom-4 z-40">
            <ChatWidget
              endpoint={"https://d-target-sb.d-rive.click/webhook/ai-data-analysis-v2"}
              title="Assistant"
              subtitle="How can I help?"
              sessionId={sessionId}
            />
          </div>
        )}
      </div>
    </div>
  );
}
