// src/components/chat/api.ts

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function looksLikeAnalysisDetail(detail: unknown): boolean {
  if (!isRecord(detail)) return false;

  if (Array.isArray((detail as Record<string, unknown>).tables) || Array.isArray((detail as Record<string, unknown>).charts)) {
    return true;
  }

  const report = (detail as Record<string, unknown>).report;
  if (isRecord(report)) {
    return Array.isArray((report as Record<string, unknown>).tables) || Array.isArray((report as Record<string, unknown>).charts);
  }

  return false;
}

function getPayloadCandidate(source: unknown): unknown {
  if (!isRecord(source)) return undefined;

  if ((source as Record<string, unknown>).payload != null) {
    return (source as Record<string, unknown>).payload;
  }

  const output = (source as Record<string, unknown>).output;
  if (output == null) return undefined;

  if (isRecord(output) && (output as Record<string, unknown>).payload != null) {
    return (output as Record<string, unknown>).payload;
  }

  return output;
}

function abortReason(signal: AbortSignal): unknown {
  const withReason = signal as AbortSignal & { reason?: unknown };
  return withReason.reason;
}

export type SendOptions = {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** Client-side timeout in ms (default 180_000 = 3 minutes). Set 0 to disable. */
  timeoutMs?: number;
};

async function parseResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { reply: text || "" };
  }
}

function throwIfBadStatus(res: Response): void {
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
}

/** Combine multiple AbortSignals into one (abort when any aborts). */
function anySignal(signals: (AbortSignal | undefined)[]): AbortSignal {
  const ctrl = new AbortController();
  const onAbort = (signal: AbortSignal) => () => ctrl.abort(abortReason(signal));
  for (const signal of signals) {
    if (!signal) continue;
    if (signal.aborted) {
      ctrl.abort(abortReason(signal));
      break;
    }
    signal.addEventListener("abort", onAbort(signal), { once: true });
  }
  return ctrl.signal;
}

/** fetch with a client-side timeout; supports environments without AbortController */
async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const timeoutMs = init.timeoutMs ?? 180_000; // default 3 min
  if (timeoutMs <= 0) {
    // no timeout at all
    return fetch(input, init);
  }

  // If AbortController is unavailable, fall back to Promise.race (doesn't cancel the underlying fetch)
  const hasAbort =
    typeof AbortController !== "undefined" &&
    typeof (AbortController as unknown) === "function";

  if (!hasAbort) {
    return await Promise.race([
      fetch(input, init),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("Client timeout exceeded")), timeoutMs);
      }),
    ]);
  }

  // Normal path with AbortController
  const timerCtrl = new AbortController();
  const timeoutId = setTimeout(() => {
    try {
      // DOMException may not exist in some Node-like envs; fallback to generic error
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      timerCtrl.abort(new DOMException("Timed out", "TimeoutError"));
    } catch {
      timerCtrl.abort();
    }
  }, timeoutMs);

  const signal = init.signal ? anySignal([init.signal, timerCtrl.signal]) : timerCtrl.signal;

  try {
    return await fetch(input, { ...init, signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Detects analysis-like JSON and fires the event your page listens for. */
export function maybeDispatchAnalysisPayload(raw: unknown): void {
  const detail = Array.isArray(raw) ? raw[0] : raw;

  if (looksLikeAnalysisDetail(detail)) {
    console.log("[chat/api] dispatching data-analysis:payload", raw);
    window.dispatchEvent(new CustomEvent("data-analysis:payload", { detail: raw }));
    return;
  }

  const candidate =
    getPayloadCandidate(raw) ??
    (Array.isArray(raw) ? getPayloadCandidate(raw[0]) : undefined);

  if (candidate && typeof candidate === "object") {
    console.log("[chat/api] dispatching data-analysis:payload", candidate);
    window.dispatchEvent(new CustomEvent("data-analysis:payload", { detail: candidate }));
  }
}

/** Send text message and auto-dispatch analysis payloads if present */
export async function sendMessage<T = unknown>(
  endpoint: string,
  sessionId: string | undefined,
  message: string,
  opts: SendOptions = {}
): Promise<T | { reply: string }> {
  const { headers, signal, timeoutMs } = opts;

  const res = await fetchWithTimeout(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(headers || {}) },
    body: JSON.stringify({ sessionId, message }),
    signal,
    timeoutMs, // 0 disables client timeout
  });
  throwIfBadStatus(res);
  const json = await parseResponse(res);
  maybeDispatchAnalysisPayload(json);
  return json as T | { reply: string };
}

/** Poll a status endpoint for a job result and dispatch when ready */
export async function pollJobUntilDone(
  statusUrl: string,
  jobId: string,
  maxMs = 180_000
): Promise<unknown> {
  const started = Date.now();
  let wait = 1200;
  while (Date.now() - started < maxMs) {
    const response = await fetch(`${statusUrl}?id=${encodeURIComponent(jobId)}`, { cache: "no-store" });
    if (response.ok) {
      const body = await response.json().catch(() => ({}));
      if (isRecord(body)) {
        if ((body as Record<string, unknown>).status === "done") {
          const result =
            (body as Record<string, unknown>).result ?? null;
          maybeDispatchAnalysisPayload(result);
          return result;
        }
        if ((body as Record<string, unknown>).status === "error") {
          const err = (body as Record<string, unknown>).error;
          const message = typeof err === "string" ? err : "Job failed";
          throw new Error(message);
        }
      }
    }
    await new Promise<void>((resolve) => setTimeout(resolve, wait));
    wait = Math.min(Math.ceil(wait * 1.4), 5000);
  }
  throw new Error("Timeout waiting for job result");
}
