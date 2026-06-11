"use client";

import { Activity, HardDrive, MemoryStick, Network } from "lucide-react";

import { MetricLineChart } from "@/components/charts/metric-line-chart";
import { MetricCard } from "@/components/ui/metric-card";
import { StatusPill } from "@/components/ui/status-pill";
import { formatRate, pct } from "@/lib/utils";
import { useSystemStream } from "@/lib/hooks";

export default function DashboardPage() {
  const { data, status, error } = useSystemStream();
  const metrics = data?.metrics;
  const history = data?.history ?? [];

  return (
    <section className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Live System Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">{data?.system.hostname ?? "Waiting for telemetry"}</p>
        </div>
        <StatusPill tone={status === "open" ? "good" : status === "connecting" ? "warn" : "danger"}>
          {status === "open" ? "Live" : status}
        </StatusPill>
      </div>

      {error ? <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="CPU" value={metrics ? pct(metrics.cpu.usage_percent) : "--"} detail="Total processor usage" />
        <MetricCard label="Memory" value={metrics ? pct(metrics.memory.usage_percent) : "--"} detail={metrics ? `${pct(metrics.swap.usage_percent)} swap` : undefined} />
        <MetricCard label="Disk" value={metrics ? pct(metrics.disk.usage_percent) : "--"} detail="Root volume usage" />
        <MetricCard
          label="Network"
          value={metrics ? formatRate(metrics.network.recv_per_sec) : "--"}
          detail={metrics ? `${formatRate(metrics.network.sent_per_sec)} sent` : undefined}
        />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <MetricLineChart title="CPU Usage" data={history} dataKey="cpu_percent" color="#0f766e" />
        <MetricLineChart title="Memory Usage" data={history} dataKey="memory_percent" color="#2563eb" />
        <MetricLineChart title="Disk Usage" data={history} dataKey="disk_percent" color="#d97706" />
        <MetricLineChart title="Network Receive" data={history} dataKey="network_recv_per_sec" color="#7c3aed" unit=" B/s" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink"><Activity className="h-4 w-4" /> Load</div>
          <div className="mt-3 text-sm text-slate-600">{metrics?.cpu.load_average?.join(" / ") ?? "Not available on this OS"}</div>
        </div>
        <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink"><MemoryStick className="h-4 w-4" /> Top Process Count</div>
          <div className="mt-3 text-sm text-slate-600">{data?.meta.process_count ?? 0} processes observed</div>
        </div>
        <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink"><HardDrive className="h-4 w-4" /> Alerts</div>
          <div className="mt-3 text-sm text-slate-600">{data?.active_alerts.length ?? 0} active threshold alerts</div>
        </div>
      </div>
    </section>
  );
}

