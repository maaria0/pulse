"use client";

import { Brain, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";

import { pulseApi } from "@/lib/api";
import { useSystemStream } from "@/lib/hooks";

export default function AiInsightsPage() {
  const { data } = useSystemStream();
  const mutation = useMutation({
    mutationFn: () => {
      if (!data) throw new Error("No live telemetry is available yet.");
      return pulseApi.analyze({
        current_metrics: data.metrics,
        top_processes: data.processes.slice(0, 10),
        active_alerts: data.active_alerts,
      });
    },
  });

  return (
    <section className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">AI Insights</h1>
          <p className="mt-1 text-sm text-slate-500">Generate diagnostics from current metrics, top processes, and active alerts.</p>
        </div>
        <button
          onClick={() => mutation.mutate()}
          disabled={!data || mutation.isPending}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
          Analyze System
        </button>
      </div>

      {mutation.error ? <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{mutation.error.message}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-line bg-white p-5 shadow-soft">
          <div className="text-sm font-semibold text-ink">Summary</div>
          <p className="mt-3 text-sm leading-6 text-slate-600">{mutation.data?.summary ?? "Run an analysis when live telemetry is available."}</p>
          <div className="mt-5 text-sm font-semibold text-ink">Likely Causes</div>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            {(mutation.data?.likely_causes ?? []).map((item) => <li key={item}>- {item}</li>)}
          </ul>
        </div>

        <div className="rounded-lg border border-line bg-white p-5 shadow-soft">
          <div className="text-sm font-semibold text-ink">Risk Assessment</div>
          <div className="mt-3 text-3xl font-semibold capitalize text-ink">{mutation.data?.risk_level ?? "Pending"}</div>
          <div className="mt-5 text-sm font-semibold text-ink">Recommendations</div>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            {(mutation.data?.recommendations ?? []).map((item) => <li key={item}>- {item}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

