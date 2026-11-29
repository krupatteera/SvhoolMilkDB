import React, { useEffect, useRef } from 'react';
import {
  Chart,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  DoughnutController,
  BarController,
  LineController,
  Filler,
} from 'chart.js';

Chart.register(
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  DoughnutController,
  BarController,
  LineController,
  Filler
);

Chart.defaults.font.family = "'Sarabun', sans-serif";

interface StatusCounts {
  drank: number;
  not_drank: number;
  allergic: number;
  absent: number;
}

export const MilkStatusDoughnutChart: React.FC<{ counts: StatusCounts }> = ({ counts }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const total = counts.drank + counts.not_drank + counts.allergic + counts.absent;

    chartRef.current = new Chart(canvasRef.current, {
      type: 'doughnut',
      data: {
        labels: ['ดื่มนม', 'ไม่ได้ดื่ม', 'แพ้นม', 'ไม่ได้มา'],
        datasets: [
          {
            data: total === 0 ? [0, 0, 0, 0] : [counts.drank, counts.not_drank, counts.allergic, counts.absent],
            backgroundColor: ['#26A69A', '#FFCA28', '#FF8A65', '#EF5350'],
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              padding: 16,
              usePointStyle: true,
              pointStyle: 'circle',
              font: { size: 13, weight: 500 },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.raw) || 0;
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return ` ${ctx.label}: ${val} คน (${pct}%)`;
              },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [counts]);

  return (
    <div className="relative h-[260px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

interface ClassroomSummaryItem {
  name: string;
  drank: number;
  not_drank: number;
  allergic: number;
  absent: number;
}

export const ClassroomBarChart: React.FC<{ items: ClassroomSummaryItem[] }> = ({ items }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels: items.map((i) => i.name),
        datasets: [
          {
            label: 'ดื่มนม',
            data: items.map((i) => i.drank),
            backgroundColor: '#26A69A',
            borderRadius: 4,
          },
          {
            label: 'ไม่ได้ดื่ม',
            data: items.map((i) => i.not_drank),
            backgroundColor: '#FFCA28',
            borderRadius: 4,
          },
          {
            label: 'แพ้นม',
            data: items.map((i) => i.allergic),
            backgroundColor: '#FF8A65',
            borderRadius: 4,
          },
          {
            label: 'ไม่ได้มา',
            data: items.map((i) => i.absent),
            backgroundColor: '#EF5350',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: { precision: 0 },
            grid: { color: 'rgba(148, 163, 184, 0.16)' },
          },
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              padding: 14,
              usePointStyle: true,
              pointStyle: 'rectRounded',
              font: { size: 12 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [items]);

  return (
    <div className="relative h-[260px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

interface TrendPoint {
  label: string;
  drank: number;
  notDrankTotal: number;
}

export const MonthlyTrendChart: React.FC<{ points: TrendPoint[] }> = ({ points }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels: points.map((p) => p.label),
        datasets: [
          {
            label: 'ดื่มนม (คน)',
            data: points.map((p) => p.drank),
            borderColor: '#0C7C82',
            backgroundColor: 'rgba(53, 180, 176, 0.18)',
            fill: true,
            tension: 0.3,
            pointRadius: 3,
            pointBackgroundColor: '#0C7C82',
          },
          {
            label: 'ไม่ได้ดื่ม / แพ้ / ขาด (คน)',
            data: points.map((p) => p.notDrankTotal),
            borderColor: '#FF8A65',
            backgroundColor: 'rgba(255, 138, 101, 0.10)',
            fill: false,
            tension: 0.3,
            pointRadius: 3,
            pointBackgroundColor: '#FF8A65',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { display: false },
          },
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
            grid: { color: 'rgba(148, 163, 184, 0.16)' },
          },
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              padding: 14,
              usePointStyle: true,
              font: { size: 12 },
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
    };
  }, [points]);

  return (
    <div className="relative h-[240px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};
