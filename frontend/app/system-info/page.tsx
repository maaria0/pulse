"use client";

import { Cpu, HardDrive, Monitor, Server } from "lucide-react";

import { MetricCard } from "@/components/ui/metric-card";
import { formatBytes, pct } from "@/lib/utils";
import { useSystemStream } from "@/lib/hooks";

export default function SystemInfoPage() {
  const { data } = useSystemStream();
  const system = data?.system;
  const metrics = data?.metrics;

  return (
    <section className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-normal text-ink">System Information</h1>
        <p className="mt-1 text-sm text-slate-500">Host, operating system, and hardware overview.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Hostname" value={system?.hostname ?? "--"} detail="Current monitored host" />
        <MetricCard label="Operating System" value={system?.os_name ?? "--"} detail={system?.architecture} />
        <MetricCard label="CPU Count" value={String(system?.cpu_count ?? "--")} detail="Logical cores" />
        <MetricCard label="Boot Time" value={system ? new Date(system.boot_time).toLocaleDateString() : "--"} detail={system ? new Date(system.boot_time).toLocaleTimeString() : undefined} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <InfoBlock icon={<Monitor className="h-4 w-4" />} title="OS Information">
          <InfoRow label="Name" value={system?.os_name ?? "--"} />
          <InfoRow label="Version" value={system?.os_version ?? "--"} />
          <InfoRow label="Architecture" value={system?.architecture ?? "--"} />
        </InfoBlock>
        <InfoBlock icon={<Cpu className="h-4 w-4" />} title="Memory">
          <InfoRow label="Total" value={metrics ? formatBytes(metrics.memory.total) : "--"} />
          <InfoRow label="Available" value={metrics ? formatBytes(metrics.memory.available) : "--"} />
          <InfoRow label="Usage" value={metrics ? pct(metrics.memory.usage_percent) : "--"} />
        </InfoBlock>
        <InfoBlock icon={<HardDrive className="h-4 w-4" />} title="Disk">
          <InfoRow label="Total" value={metrics ? formatBytes(metrics.disk.total) : "--"} />
          <InfoRow label="Free" value={metrics ? formatBytes(metrics.disk.free) : "--"} />
          <InfoRow label="Usage" value={metrics ? pct(metrics.disk.usage_percent) : "--"} />
        </InfoBlock>
      </div>

      <div className="mt-4 rounded-lg border border-line bg-white p-4 shadow-soft">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <Server className="h-4 w-4" />
          Hardware Overview
        </div>
        <div className="grid gap-3 text-sm text-slate-600 md:grid-cols-2">
          <InfoRow label="CPU Usage" value={metrics ? pct(metrics.cpu.usage_percent) : "--"} />
          <InfoRow label="Swap Usage" value={metrics ? pct(metrics.swap.usage_percent) : "--"} />
          <InfoRow label="Bytes Sent" value={metrics ? formatBytes(metrics.network.bytes_sent) : "--"} />
          <InfoRow label="Bytes Received" value={metrics ? formatBytes(metrics.network.bytes_recv) : "--"} />
        </div>
      </div>
    </section>
  );
}

function InfoBlock({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        {icon}
        {title}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className="truncate text-right font-medium text-ink">{value}</span>
    </div>
  );
}

