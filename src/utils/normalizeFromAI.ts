import type { ChartDataRow, ColumnInfo, Payload } from "../components/chat/types";

type TableRow = (string | number)[];

type NormalizedTable = {
  id: string;
  columns: string[];
  rows: TableRow[];
};

/** Incoming chart shapes from AI payload (narrow, no any) */
interface IncomingSeriesItem {
  name?: string;
  yKey?: string;
}
interface IncomingChartSpec {
  xKey?: string;
  yKey?: string; // may be empty if series[] is used
  series?: IncomingSeriesItem[];
}
interface IncomingChart {
  id?: string;
  type?: string; // e.g., "groupedBar", "bar", "line", etc.
  spec?: IncomingChartSpec;
}

/** Runtime guards */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isIncomingChart(value: unknown): value is IncomingChart {
  return isRecord(value);
}
function isIncomingChartSpec(value: unknown): value is IncomingChartSpec {
  return isRecord(value);
}

/** Small coercers */
function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item : String(item ?? "")));
}

function toRowMatrix(value: unknown): TableRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(Array.isArray)
    .map((row) =>
      (row as unknown[]).map((cell) =>
        typeof cell === "number" || typeof cell === "string" ? cell : cell == null ? "" : String(cell)
      )
    );
}

function normalizeTable(table: unknown, fallbackId: string): NormalizedTable | null {
  if (!isRecord(table)) return null;
  const columns = toStringArray(table.columns);
  const rows = toRowMatrix(table.rows);
  const id = typeof table.name === "string" && table.name ? table.name : fallbackId;
  return { id, columns, rows };
}

/** Map many incoming chart types to your supported union: "line" | "bar" | "scatter" */
function mapChartType(t?: string): "line" | "bar" | "scatter" {
  const v = (t ?? "line").toLowerCase();
  if (v === "bar" || v === "horizontalbar" || v === "stackedbar" || v === "groupedbar" || v === "histogram") return "bar";
  if (v === "scatter" || v === "bubble") return "scatter";
  return "line";
}

/** Build ChartDataRow for a single xKey/yKey */
function toXY(table: NormalizedTable | undefined, xKey: string, yKey: string): ChartDataRow[] {
  if (!table) return [];
  const xIndex = table.columns.indexOf(xKey);
  const yIndex = table.columns.indexOf(yKey);
  if (xIndex < 0 || yIndex < 0) return [];

  return table.rows.map((row) => {
    const xVal: string | number | null = (row[xIndex] as string | number | undefined) ?? null;
    const yVal: string | number | null = (row[yIndex] as string | number | undefined) ?? null;
    const datum: Record<string, string | number | null> = { [xKey]: xVal, [yKey]: yVal };
    return datum as ChartDataRow;
  });
}

function summarizeText(summary: unknown, fallback: unknown): string {
  if (Array.isArray(summary)) {
    return summary.filter(Boolean).map((item) => String(item)).join(" ");
  }
  if (typeof summary === "string") return summary;
  if (typeof fallback === "string") return fallback;
  return "";
}

function extractInsights(summary: unknown): Array<{ title: string; text: string }> {
  if (!Array.isArray(summary)) return [];
  return summary
    .map((item) => String(item))
    .filter((item) => item.length > 0)
    .map((text) => ({ title: text, text }));
}

function inferTables(source: Record<string, unknown>, report: Record<string, unknown>): NormalizedTable[] {
  const candidates: NormalizedTable[] = [];

  const reportTables = (report as { tables?: unknown }).tables;
  if (Array.isArray(reportTables)) {
    reportTables.forEach((table, index) => {
      const normalized = normalizeTable(table, `table_${index + 1}`);
      if (normalized) candidates.push(normalized);
    });
  }

  if (candidates.length === 0 && Array.isArray((source as { tables?: unknown }).tables)) {
    (source as { tables: unknown[] }).tables.forEach((table, index) => {
      const normalized = normalizeTable(table, `table_${index + 1}`);
      if (normalized) candidates.push(normalized);
    });
  }

  return candidates;
}

/**
 * Expand multi-series charts:
 * - If spec.series has multiple yKeys (like your groupedBar payload),
 *   emit ONE chart per series (all "bar"), each with its own y and title.
 * - If only yKey is provided, emit a single chart.
 * - Unknown/extra types are mapped safely via mapChartType().
 */
function buildCharts(
  report: Record<string, unknown>,
  source: Record<string, unknown>,
  table: NormalizedTable | undefined
): Payload["charts"] {
  const reportCharts = (report as { charts?: unknown }).charts;
  const sourceCharts = (source as { charts?: unknown }).charts;
  const chartsSource: IncomingChart[] = Array.isArray(reportCharts)
    ? (reportCharts.filter(isIncomingChart) as IncomingChart[])
    : Array.isArray(sourceCharts)
    ? (sourceCharts.filter(isIncomingChart) as IncomingChart[])
    : [];

  const out: Payload["charts"] = [];

  chartsSource.forEach((chart, index) => {
    const spec = isIncomingChartSpec(chart.spec) ? chart.spec : {};
    const xKey = typeof spec.xKey === "string" && spec.xKey ? spec.xKey : "x";
    const yKeyRaw = typeof spec.yKey === "string" ? spec.yKey : "";
    const mappedType = mapChartType(chart.type);
    const baseId = typeof chart.id === "string" && chart.id ? chart.id : `chart_${index + 1}`;

    const series = Array.isArray(spec.series) ? spec.series : [];

    // Case A: multi-series (e.g., groupedBar) -> fan-out to multiple "bar" charts
    if (series.length > 0) {
      series.forEach((s, si) => {
        const yKey = typeof s.yKey === "string" && s.yKey ? s.yKey : yKeyRaw || "y";
        const title = typeof s.name === "string" && s.name ? s.name : yKey;
        const id = `${baseId}_${si + 1}`;
        out.push({
          id,
          type: mappedType === "line" ? "line" : mappedType === "scatter" ? "scatter" : "bar",
          title,
          x: xKey,
          y: yKey,
          data: toXY(table, xKey, yKey),
        });
      });
      return;
    }

    // Case B: single series yKey (normal bar/line/scatter)
    const yKey = yKeyRaw && yKeyRaw.length > 0 ? yKeyRaw : "y";
    const title = yKey;
    out.push({
      id: baseId,
      type: mappedType,
      title,
      x: xKey,
      y: yKey,
      data: toXY(table, xKey, yKey),
    });
  });

  return out;
}

function inferColumnsInfo(table: NormalizedTable | undefined): ColumnInfo[] {
  if (!table) return [];
  const rowsCount = table.rows.length;
  return table.columns.map((name, index): ColumnInfo => {
    const values = table.rows.map((row) => row[index] ?? null);
    const unique = new Set(values).size;
    const missing = values.filter((value) => value == null || value === "").length;
    const dtype: ColumnInfo["dtype"] = /date|time|bucket/i.test(name) ? "date" : "number";
    return {
      name,
      dtype,
      missing_rate: rowsCount ? missing / rowsCount : 0,
      unique,
      outliers: 0,
    };
  });
}

export function normalizeFromAI(input: unknown): Payload {
  const rootCandidate = Array.isArray(input) ? input[0] : input;
  const root = isRecord(rootCandidate) ? rootCandidate : {};
  const reportCandidate = (root as { report?: unknown }).report;
  const report = isRecord(reportCandidate) ? reportCandidate : root;

  const tables = inferTables(root, report);
  const firstTable = tables[0];

  const charts = buildCharts(report, root, firstTable);
  const summary = summarizeText((report as { summary?: unknown }).summary, (root as { summarization?: unknown }).summarization);
  const insights = extractInsights((report as { summary?: unknown }).summary);

  const rowsCount = firstTable?.rows.length ?? 0;
  const colsCount = firstTable?.columns.length ?? 0;

  return {
    ver: typeof (root as { version?: unknown }).version === "string" && (root as { version?: string }).version
      ? (root as { version: string }).version
      : "ai_report_v1",
    summary,
    insights,
    quality: { label: "good", score: 90, reasons: [] },
    dataset: {
      rows: rowsCount,
      cols: colsCount,
      duplicate_rate: 0,
      columns_info: inferColumnsInfo(firstTable),
    },
    tables,
    charts,
    recommendations: [],
  };
}
