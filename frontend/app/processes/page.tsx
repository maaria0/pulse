"use client";

import { ArrowDownUp, Cpu, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { StatusPill } from "@/components/ui/status-pill";
import { pct } from "@/lib/utils";
import { useSortedProcesses, useSystemStream } from "@/lib/hooks";

type SortKey = "cpu" | "memory" | "pid" | "name";

export default function ProcessesPage() {
  const { data, status } = useSystemStream();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("cpu");
  const sorted = useSortedProcesses(data?.processes ?? [], sortKey);

  const statuses = useMemo(() => Array.from(new Set((data?.processes ?? []).map((process) => process.status))).sort(), [data?.processes]);
  const filtered = sorted.filter((process) => {
    const matchesQuery = `${process.name} ${process.pid}`.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === "all" || process.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const topCpu = sorted.slice(0, 5);
  const topMemory = [...(data?.processes ?? [])].sort((a, b) => b.memory_percent - a.memory_percent).slice(0, 5);

  return (
    <section className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Processes</h1>
          <p className="mt-1 text-sm text-slate-500">Search, filter, and sort active processes from the live stream.</p>
        </div>
        <StatusPill tone={status === "open" ? "good" : "warn"}>{status}</StatusPill>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ProcessList title="Top CPU Consumers" processes={topCpu} metric="cpu" />
        <ProcessList title="Top Memory Consumers" processes={topMemory} metric="memory" />
      </div>

      <div className="mt-6 rounded-lg border border-line bg-white shadow-soft">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-64 flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm outline-none focus:border-accent"
              placeholder="Search name or PID"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            className="h-10 rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            {statuses.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-line bg-white px-3 text-sm outline-none focus:border-accent"
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
          >
            <option value="cpu">Sort by CPU</option>
            <option value="memory">Sort by Memory</option>
            <option value="pid">Sort by PID</option>
            <option value="name">Sort by Name</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-panel text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">PID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">CPU</th>
                <th className="px-4 py-3">Memory</th>
                <th className="px-4 py-3">Threads</th>
                <th className="px-4 py-3">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((process) => (
                <tr key={process.pid} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs">{process.pid}</td>
                  <td className="px-4 py-3 font-medium text-ink">{process.name}</td>
                  <td className="px-4 py-3">{process.status}</td>
                  <td className="px-4 py-3">{pct(process.cpu_percent)}</td>
                  <td className="px-4 py-3">{pct(process.memory_percent)}</td>
                  <td className="px-4 py-3">{process.thread_count}</td>
                  <td className="px-4 py-3 text-slate-500">{process.start_time ? new Date(process.start_time).toLocaleString() : "n/a"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function ProcessList({ title, processes, metric }: { title: string; processes: { pid: number; name: string; cpu_percent: number; memory_percent: number }[]; metric: "cpu" | "memory" }) {
  return (
    <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        {metric === "cpu" ? <Cpu className="h-4 w-4" /> : <ArrowDownUp className="h-4 w-4" />}
        {title}
      </div>
      <div className="space-y-3">
        {processes.map((process) => {
          const value = metric === "cpu" ? process.cpu_percent : process.memory_percent;
          return (
            <div key={process.pid}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="truncate font-medium text-ink">{process.name}</span>
                <span className="text-slate-500">{pct(value)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(value, 100)}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

