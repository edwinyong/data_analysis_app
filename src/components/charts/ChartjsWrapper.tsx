// src/components/charts/ChartJSWrapper.tsx
import { useRef, useEffect } from "react";

// global Chart comes from the CDN <script> in index.html
type ChartType = "line" | "bar" | "scatter" | "pie" | "doughnut" | "radar" | "bubble";

// Minimal structural types to satisfy TypeScript while Chart.js is loaded globally
type ChartData = Record<string, unknown>;
type ChartOptions = Record<string, unknown>;
type ChartInstance = { destroy(): void };

interface ChartConfig {
  type: ChartType;
  data: ChartData;
  options?: ChartOptions;
}

declare const Chart: new (context: HTMLCanvasElement, config: ChartConfig) => ChartInstance;

type Props = {
  id: string;
  type: ChartType;
  data: ChartData;
  options?: ChartOptions;
};

export default function ChartJSWrapper({ id, type, data, options }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<ChartInstance | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Destroy old chart instance if re-render
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        ...options,
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [type, data, options]);

  return (
    <div className="w-full h-[320px]">
      <canvas id={id} ref={canvasRef}></canvas>
    </div>
  );
}
