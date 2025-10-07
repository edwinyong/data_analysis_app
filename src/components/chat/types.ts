export type Message = { who: "bot" | "user"; text: string; typing?: boolean }

export type ColumnInfo = {
  name: string;
  dtype: "number" | "string" | "date" | "boolean";
  missing_rate: number;
  unique: number;
  outliers: number;
};

export type ChartDataRow = Record<string, string | number | null>;
export type ChartSeries = { name: string; y: string };
export type RadarDataset = { label: string; data: number[]; backgroundColor?: string; borderColor?: string; pointBackgroundColor?: string };

export type Chart =
  | { id: string; type: "line"; title: string; x: string; y: string; data: ChartDataRow[] }
  | { id: string; type: "bar"; title: string; x: string; y: string; data: ChartDataRow[] }
  | { id: string; type: "histogram"; title: string; x: string; y: string; data: { bin_start: number; bin_end: number; count: number }[] }
  | { id: string; type: "scatter"; title: string; x: string; y: string; data: ChartDataRow[] }
  | { id: string; type: "grouped_bar"; title?: string; x: string; series: ChartSeries[]; data: ChartDataRow[] }
  | { id: string; type: "stacked_bar"; title?: string; x: string; series: ChartSeries[]; data: ChartDataRow[] }
  | { id: string; type: "horizontal_bar"; title?: string; x: string; y: string; data: ChartDataRow[] }
  | { id: string; type: "multi_line"; title?: string; x: string; series: ChartSeries[]; data: ChartDataRow[] }
  | ({ id: string; type: "area"; title?: string; x: string; data: ChartDataRow[] } & (
      | { y: string; series?: never }
      | { series: ChartSeries[]; y?: never }
    ))
  | { id: string; type: "pie"; title?: string; labelKey: string; valueKey: string; data: ChartDataRow[] }
  | { id: string; type: "doughnut"; title?: string; labelKey: string; valueKey: string; data: ChartDataRow[] }
  | ({ id: string; type: "radar"; title?: string } & (
      | { labels: string[]; datasets: RadarDataset[]; data?: never; axesKey?: never; valueKey?: never }
      | { axesKey: string; valueKey: string; data: ChartDataRow[]; labels?: never; datasets?: never }
    ))
  | ({ id: string; type: "bubble"; title?: string; data: ChartDataRow[] } & (
      | { x: string; y: string; r: string; xKey?: never; yKey?: never; rKey?: never }
      | { xKey: string; yKey: string; rKey: string; x?: never; y?: never; r?: never }
    ));

export type Payload = {
  ver: string;
  dataset: { rows: number; cols: number; columns_info: ColumnInfo[]; duplicate_rate: number };
  quality: { label: "good" | "bad"; score: number; reasons: string[] };
  summary: string;
  insights: { title: string; text: string }[];
  charts: Chart[];
  tables?: { id: string; columns: string[]; rows: (string | number)[][] }[];
  recommendations: string[];
};


export type ChatWidgetProps = {
  endpoint: string;
  project?: string;
  title?: string;
  subtitle?: string;
  starting?: string;
  greeting?: string;
  headers?: Record<string, string>;
  theme?: Theme;
  typeSpeed?: number; // ms per character (fake typing)
  sessionId?: string;
};

export type Theme = "light" | "dark" | "auto";
