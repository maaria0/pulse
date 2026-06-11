"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Save } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import { pulseApi } from "@/lib/api";
import { pct } from "@/lib/utils";
import { useAlerts, useSystemStream } from "@/lib/hooks";
import type { AlertThresholds } from "@/types/pulse";

export default function AlertsPage() {
  const { data } = useSystemStream();
  const alertsQuery = useAlerts();
  const queryClient = useQueryClient();
  const active = data?.active_alerts ?? [];
  const history = alertsQuery.data?.history ?? active;
  const thresholds = data?.alert_thresholds ?? alertsQuery.data?.thresholds ?? { cpu: 90, memory: 90, disk: 90 };
  const [draftThresholds, setDraftThresholds] = useState<AlertThresholds>(thresholds);

  useEffect(() => {
    setDraftThresholds(thresholds);
  }, [thresholds.cpu, thresholds.memory, thresholds.disk]);

  const thresholdMutation = useMutation({
    mutationFn: pulseApi.updateAlertThresholds,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
  });

  const saveThresholds = () => {
    thresholdMutation.mutate(draftThresholds);
  };

  return (
    <section className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-normal text-ink">Alerts</h1>
        <p className="mt-1 text-sm text-slate-500">Threshold events generated from CPU, memory, and disk usage.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <AlertTriangle className="h-4 w-4 text-danger" />
            Active Alerts
          </div>
          <div className="space-y-3">
            {active.length ? (
              active.map((alert) => <AlertRow key={alert.id} alert={alert} />)
            ) : (
              <div className="flex items-center gap-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                No active threshold breaches.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white p-4 shadow-soft">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="text-sm font-semibold text-ink">Alert Thresholds</div>
            <button
              onClick={saveThresholds}
              disabled={thresholdMutation.isPending}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Save
            </button>
          </div>
          <div className="space-y-4 text-sm text-slate-600">
            <ThresholdEditor
              label="CPU"
              metricValue={data?.metrics.cpu.usage_percent ?? 0}
              threshold={draftThresholds.cpu}
              onChange={(value) => setDraftThresholds((current) => ({ ...current, cpu: value }))}
            />
            <ThresholdEditor
              label="Memory"
              metricValue={data?.metrics.memory.usage_percent ?? 0}
              threshold={draftThresholds.memory}
              onChange={(value) => setDraftThresholds((current) => ({ ...current, memory: value }))}
            />
            <ThresholdEditor
              label="Disk"
              metricValue={data?.metrics.disk.usage_percent ?? 0}
              threshold={draftThresholds.disk}
              onChange={(value) => setDraftThresholds((current) => ({ ...current, disk: value }))}
            />
          </div>
          {thresholdMutation.error ? <div className="mt-3 text-xs text-red-600">{thresholdMutation.error.message}</div> : null}
          {thresholdMutation.isSuccess ? <div className="mt-3 text-xs text-emerald-700">Thresholds saved.</div> : null}
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-line bg-white p-4 shadow-soft">
        <div className="mb-4 text-sm font-semibold text-ink">Historical Alerts</div>
        <div className="text-sm text-slate-500">
          The backend maintains alert history in memory. Keep the stream active to observe new and resolved events.
        </div>
        <div className="mt-4 space-y-3">
          {history.length ? history.map((alert) => <AlertRow key={`history-${alert.id}`} alert={alert} />) : <div className="text-sm text-slate-500">No alert events have been recorded.</div>}
        </div>
      </div>
    </section>
  );
}

function ThresholdEditor({
  label,
  metricValue,
  threshold,
  onChange,
}: {
  label: string;
  metricValue: number;
  threshold: number;
  onChange: (value: number) => void;
}) {
  const clampedThreshold = Math.min(Math.max(threshold, 1), 100);

  return (
    <div>
      <div className="mb-1 flex justify-between">
        <span>{label}</span>
        <span>{pct(metricValue)} / {pct(clampedThreshold)}</span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-warn" style={{ width: `${Math.min(metricValue, 100)}%` }} />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <input
          type="range"
          min={1}
          max={100}
          value={clampedThreshold}
          onChange={(event) => onChange(Number(event.target.value))}
          className="w-full accent-teal-700"
        />
        <input
          type="number"
          min={1}
          max={100}
          value={clampedThreshold}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-9 w-20 rounded-md border border-line px-2 text-right text-sm outline-none focus:border-accent"
        />
      </div>
    </div>
  );
}

function AlertRow({ alert }: { alert: { metric: string; message: string; value: number; threshold: number; created_at: string; resolved_at: string | null } }) {
  return (
    <div className="rounded-md border border-red-100 bg-red-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="font-medium text-red-800">{alert.message}</div>
        <StatusPill tone={alert.resolved_at ? "neutral" : "danger"}>{alert.resolved_at ? "Resolved" : "Active"}</StatusPill>
      </div>
      <div className="mt-2 text-xs text-red-700">
        {alert.metric.toUpperCase()} {pct(alert.value)} exceeded {pct(alert.threshold)} at {new Date(alert.created_at).toLocaleString()}
      </div>
    </div>
  );
}
