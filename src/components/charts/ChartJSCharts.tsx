import { type ReactNode } from "react";
import ChartJSWrapper from "./ChartjsWrapper";
import type { Chart, ChartDataRow, ChartSeries, RadarDataset } from "../chat/types";

/** ---------- Type picks from your union ---------- */
type LineChartSpec = Extract<Chart, { type: "line" }>;
type BarChartSpec = Extract<Chart, { type: "bar" }>;
type ScatterChartSpec = Extract<Chart, { type: "scatter" }>;
type HistogramChartSpec = Extract<Chart, { type: "histogram" }>;

type StackedBarSpec = Extract<Chart, { type: "stacked_bar" }>;
type GroupedBarSpec = Extract<Chart, { type: "grouped_bar" }>;
type MultiLineSpec = Extract<Chart, { type: "multi_line" }>;
type AreaSpec = Extract<Chart, { type: "area" }>;
type PieSpec = Extract<Chart, { type: "pie" }>;
type DoughnutSpec = Extract<Chart, { type: "doughnut" }>;
type RadarSpec = Extract<Chart, { type: "radar" }>;
type BubbleSpec = Extract<Chart, { type: "bubble" }>;
type HorizontalBarSpec = Extract<Chart, { type: "horizontal_bar" }>;

type ChartCardProps = {
  title?: string;
  children: ReactNode;
};

function ChartCard({ title, children }: ChartCardProps) {
  return (
    <div className="card p-3">
      {title ? <p className="font-semibold mb-2 text-slate-500" >{title}</p> : null}
      <div className="h-[320px]">{children}</div>
    </div>
  );
}

/** ---------- Helpers ---------- */
const PALETTE = [
  "rgba(59,130,246,0.7)",
  "rgba(34,197,94,0.7)",
  "rgba(244,114,182,0.7)",
  "rgba(234,179,8,0.7)",
  "rgba(139,92,246,0.7)",
  "rgba(239,68,68,0.7)",
  "rgba(20,184,166,0.7)",
  "rgba(99,102,241,0.7)",
];

function colorAt(i: number): string {
  return PALETTE[i % PALETTE.length];
}

function readNumber(row: ChartDataRow, key: string): number {
  const value = row[key];
  if (typeof value === "number") return value;
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readString(row: ChartDataRow, key: string): string {
  const value = row[key];
  if (typeof value === "string") return value;
  if (typeof value === "number") return value.toString();
  return value == null ? "" : String(value);
}

function buildSeriesDatasets(
  series: ChartSeries[],
  data: ChartDataRow[],
  xKey: string,
  opts?: { area?: boolean }
) {
  return series.map((s, i) => ({
    label: s.name || s.y,
    data: data.map((row) => readNumber(row, s.y)),
    borderColor: colorAt(i),
    backgroundColor: colorAt(i),
    tension: 0.3,
    fill: opts?.area ?? false,
    parsing: { xAxisKey: xKey, yAxisKey: s.y },
  }));
}

function hasSeries(spec: AreaSpec): spec is AreaSpec & { series: ChartSeries[] } {
  return Array.isArray(spec.series) && spec.series.length > 0;
}

function hasRadarDatasets(spec: RadarSpec): spec is RadarSpec & { labels: string[]; datasets: RadarDataset[] } {
  return Array.isArray(spec.labels) && Array.isArray(spec.datasets);
}

function usesExplicitKeys(spec: BubbleSpec): spec is BubbleSpec & { xKey: string; yKey: string; rKey: string } {
  return typeof spec.xKey === "string" && typeof spec.yKey === "string" && typeof spec.rKey === "string";
}

/** ---------- Base charts ---------- */
export function LineChart({ spec }: { spec: LineChartSpec }) {
  const chartData = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: [
      {
        label: spec.title || spec.y,
        data: spec.data.map((row) => readNumber(row, spec.y)),
        borderColor: colorAt(0),
        backgroundColor: "rgba(59,130,246,0.3)",
        tension: 0.3,
      },
    ],
  };
  return (
    <ChartCard title={spec.title || "Line Chart"}>
      <ChartJSWrapper id={spec.id} type="line" data={chartData} />
    </ChartCard>
  );
}

export function BarChart({ spec }: { spec: BarChartSpec }) {
  const chartData = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: [
      {
        label: spec.title || spec.y,
        data: spec.data.map((row) => readNumber(row, spec.y)),
        backgroundColor: colorAt(0),
      },
    ],
  };
  return (
    <ChartCard title={spec.title || "Bar Chart"}>
      <ChartJSWrapper id={spec.id} type="bar" data={chartData} />
    </ChartCard>
  );
}

export function ScatterChart({ spec }: { spec: ScatterChartSpec }) {
  const chartData = {
    datasets: [
      {
        label: spec.title || `${spec.x} vs ${spec.y}`,
        data: spec.data.map((row) => ({ x: readNumber(row, spec.x), y: readNumber(row, spec.y) })),
        backgroundColor: colorAt(0),
      },
    ],
  };
  const options = {
    scales: { x: { type: "linear", position: "bottom" } },
  };
  return (
    <ChartCard title={spec.title || "Scatter Chart"}>
      <ChartJSWrapper id={spec.id} type="scatter" data={chartData} options={options} />
    </ChartCard>
  );
}

export function HistogramChart({ spec }: { spec: HistogramChartSpec }) {
  const chartData = {
    labels: spec.data.map((d) => `${d.bin_start} - ${d.bin_end}`),
    datasets: [
      {
        label: spec.title || `${spec.x} Histogram`,
        data: spec.data.map((d) => d.count),
        backgroundColor: colorAt(0),
      },
    ],
  };
  return (
    <ChartCard title={spec.title || "Histogram Chart"}>
      <ChartJSWrapper id={spec.id} type="bar" data={chartData} />
    </ChartCard>
  );
}

/** ---------- Advanced charts ---------- */
export function GroupedBarChart({ spec }: { spec: GroupedBarSpec }) {
  const data = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: buildSeriesDatasets(spec.series, spec.data, spec.x),
  };
  return (
    <ChartCard title={spec.title || "Grouped Bar"}>
      <ChartJSWrapper id={spec.id} type="bar" data={data} />
    </ChartCard>
  );
}

export function StackedBarChart({ spec }: { spec: StackedBarSpec }) {
  const data = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: buildSeriesDatasets(spec.series, spec.data, spec.x),
  };
  const options = {
    scales: {
      x: { stacked: true },
      y: { stacked: true },
    },
  };
  return (
    <ChartCard title={spec.title || "Stacked Bar"}>
      <ChartJSWrapper id={spec.id} type="bar" data={data} options={options} />
    </ChartCard>
  );
}

export function HorizontalBarChart({ spec }: { spec: HorizontalBarSpec }) {
  const data = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: [
      {
        label: spec.title || spec.y,
        data: spec.data.map((row) => readNumber(row, spec.y)),
        backgroundColor: colorAt(0),
      },
    ],
  };
  const options = { indexAxis: "y" as const };
  return (
    <ChartCard title={spec.title || "Horizontal Bar"}>
      <ChartJSWrapper id={spec.id} type="bar" data={data} options={options} />
    </ChartCard>
  );
}

export function MultiLineChart({ spec }: { spec: MultiLineSpec }) {
  const data = {
    labels: spec.data.map((row) => readString(row, spec.x)),
    datasets: buildSeriesDatasets(spec.series, spec.data, spec.x),
  };
  return (
    <ChartCard title={spec.title || "Multi-Line"}>
      <ChartJSWrapper id={spec.id} type="line" data={data} />
    </ChartCard>
  );
}

export function AreaChart({ spec }: { spec: AreaSpec }) {
  const labels = spec.data.map((row) => readString(row, spec.x));
  const datasets = hasSeries(spec)
    ? buildSeriesDatasets(spec.series, spec.data, spec.x, { area: true })
    : [
        {
          label: spec.title || spec.y,
          data: spec.data.map((row) => readNumber(row, spec.y)),
          borderColor: colorAt(0),
          backgroundColor: colorAt(0),
          tension: 0.3,
          fill: true,
        },
      ];
  return (
    <ChartCard title={spec.title || "Area Chart"}>
      <ChartJSWrapper id={spec.id} type="line" data={{ labels, datasets }} />
    </ChartCard>
  );
}

export function PieChart({ spec }: { spec: PieSpec }) {
  const labels = spec.data.map((row) => readString(row, spec.labelKey));
  const values = spec.data.map((row) => readNumber(row, spec.valueKey));
  const data = {
    labels,
    datasets: [
      {
        label: spec.title || spec.valueKey,
        data: values,
        backgroundColor: labels.map((_, i) => colorAt(i)),
      },
    ],
  };
  return (
    <ChartCard title={spec.title || "Pie Chart"}>
      <ChartJSWrapper id={spec.id} type="pie" data={data} />
    </ChartCard>
  );
}

export function DoughnutChart({ spec }: { spec: DoughnutSpec }) {
  const labels = spec.data.map((row) => readString(row, spec.labelKey));
  const values = spec.data.map((row) => readNumber(row, spec.valueKey));
  const data = {
    labels,
    datasets: [
      {
        label: spec.title || spec.valueKey,
        data: values,
        backgroundColor: labels.map((_, i) => colorAt(i)),
      },
    ],
  };
  return (
    <ChartCard title={spec.title || "Doughnut Chart"}>
      <ChartJSWrapper id={spec.id} type="doughnut" data={data} />
    </ChartCard>
  );
}

export function RadarChart({ spec }: { spec: RadarSpec }) {
  const data = hasRadarDatasets(spec)
    ? { labels: spec.labels, datasets: spec.datasets }
    : {
        labels: spec.data.map((row) => readString(row, spec.axesKey)),
        datasets: [
          {
            label: spec.title || spec.valueKey,
            data: spec.data.map((row) => readNumber(row, spec.valueKey)),
            backgroundColor: "rgba(59,130,246,0.25)",
            borderColor: colorAt(0),
            pointBackgroundColor: colorAt(0),
          },
        ],
      };
  return (
    <ChartCard title={spec.title || "Radar Chart"}>
      <ChartJSWrapper id={spec.id} type="radar" data={data} />
    </ChartCard>
  );
}

export function BubbleChart({ spec }: { spec: BubbleSpec }) {
  const { xKey, yKey, rKey } = usesExplicitKeys(spec)
    ? { xKey: spec.xKey, yKey: spec.yKey, rKey: spec.rKey }
    : { xKey: spec.x, yKey: spec.y, rKey: spec.r };

  const data = {
    datasets: [
      {
        label: spec.title || `${xKey} x ${yKey}`,
        data: spec.data.map((row) => ({
          x: readNumber(row, xKey),
          y: readNumber(row, yKey),
          r: readNumber(row, rKey),
        })),
        backgroundColor: "rgba(59,130,246,0.5)",
      },
    ],
  };
  const options = {
    scales: {
      x: { beginAtZero: true },
      y: { beginAtZero: true },
    },
  };
  return (
    <ChartCard title={spec.title || "Bubble Chart"}>
      <ChartJSWrapper id={spec.id} type="bubble" data={data} options={options} />
    </ChartCard>
  );
}
