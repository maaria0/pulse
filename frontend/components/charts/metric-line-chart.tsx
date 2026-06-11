"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { HistoryPoint } from "@/types/pulse";

export function MetricLineChart({
  title,
  data,
  dataKey,
  color,
  unit = "%",
}: {
  title: string;
  data: HistoryPoint[];
  dataKey: keyof HistoryPoint;
  color: string;
  unit?: string;
}) {
  const chartData = data.map((point) => ({
    ...point,
    time: new Date(point.timestamp).toLocaleTimeString([], { minute: "2-digit", second: "2-digit" }),
  }));

  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
      <div className="mb-3 text-sm font-semibold text-ink">{title}</div>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id={`${String(dataKey)}Gradient`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.32} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e5edf4" strokeDasharray="3 3" />
            <XAxis dataKey="time" minTickGap={28} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} unit={unit} width={52} />
            <Tooltip formatter={(value: number) => [`${value.toFixed(1)}${unit}`, title]} />
            <Area type="monotone" dataKey={dataKey} stroke={color} fill={`url(#${String(dataKey)}Gradient)`} strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

