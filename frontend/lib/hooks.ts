"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { pulseApi } from "@/lib/api";
import type { StreamPayload } from "@/types/pulse";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws/system";

export function useSystemStream() {
  const [data, setData] = useState<StreamPayload | null>(null);
  const [status, setStatus] = useState<"connecting" | "open" | "closed">("connecting");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    setStatus("connecting");

    ws.onopen = () => setStatus("open");
    ws.onmessage = (event) => setData(JSON.parse(event.data) as StreamPayload);
    ws.onerror = () => setError("Live stream connection failed.");
    ws.onclose = () => setStatus("closed");

    return () => ws.close();
  }, []);

  return { data, status, error };
}

export function useSystemInfo() {
  return useQuery({ queryKey: ["system-info"], queryFn: pulseApi.systemInfo });
}

export function useProcesses() {
  return useQuery({ queryKey: ["processes"], queryFn: pulseApi.processes, refetchInterval: false });
}

export function useAlerts() {
  return useQuery({
    queryKey: ["alerts"],
    queryFn: async () => ({
      active: await pulseApi.activeAlerts(),
      history: await pulseApi.alertHistory(),
      thresholds: await pulseApi.alertThresholds(),
    }),
  });
}

export function useSortedProcesses(processes: StreamPayload["processes"], sortKey: "cpu" | "memory" | "pid" | "name") {
  return useMemo(() => {
    return [...processes].sort((a, b) => {
      if (sortKey === "cpu") return b.cpu_percent - a.cpu_percent;
      if (sortKey === "memory") return b.memory_percent - a.memory_percent;
      if (sortKey === "pid") return a.pid - b.pid;
      return a.name.localeCompare(b.name);
    });
  }, [processes, sortKey]);
}
