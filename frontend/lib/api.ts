import type {
  AiDiagnosticsRequest,
  AiDiagnosticsResponse,
  Alert,
  AlertThresholds,
  HistoryPoint,
  ProcessInfo,
  SystemInfo,
  SystemMetrics,
} from "@/types/pulse";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Pulse API request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export const pulseApi = {
  systemInfo: () => request<SystemInfo>("/system/info"),
  metrics: () => request<SystemMetrics>("/system/metrics"),
  processes: () => request<ProcessInfo[]>("/system/processes"),
  history: () => request<HistoryPoint[]>("/system/history"),
  activeAlerts: () => request<Alert[]>("/alerts/active"),
  alertHistory: () => request<Alert[]>("/alerts/history"),
  alertThresholds: () => request<AlertThresholds>("/alerts/thresholds"),
  updateAlertThresholds: (payload: Partial<AlertThresholds>) =>
    request<AlertThresholds>("/alerts/thresholds", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  analyze: (payload: AiDiagnosticsRequest) =>
    request<AiDiagnosticsResponse>("/ai/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
