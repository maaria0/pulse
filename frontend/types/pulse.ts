export type RiskLevel = "low" | "medium" | "high" | "critical";
export type AlertSeverity = "warning" | "critical";

export interface SystemInfo {
  os_name: string;
  os_version: string;
  architecture: string;
  hostname: string;
  cpu_count: number;
  boot_time: string;
}

export interface CpuMetrics {
  usage_percent: number;
  load_average: [number, number, number] | null;
}

export interface MemoryMetrics {
  total: number;
  available: number;
  used: number;
  usage_percent: number;
}

export interface SwapMetrics {
  total: number;
  used: number;
  free: number;
  usage_percent: number;
}

export interface DiskMetrics {
  total: number;
  used: number;
  free: number;
  usage_percent: number;
}

export interface NetworkStats {
  bytes_sent: number;
  bytes_recv: number;
  packets_sent: number;
  packets_recv: number;
  sent_per_sec: number;
  recv_per_sec: number;
}

export interface SystemMetrics {
  timestamp: string;
  cpu: CpuMetrics;
  memory: MemoryMetrics;
  swap: SwapMetrics;
  disk: DiskMetrics;
  network: NetworkStats;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  status: string;
  cpu_percent: number;
  memory_percent: number;
  thread_count: number;
  start_time: string | null;
}

export interface HistoryPoint {
  timestamp: string;
  cpu_percent: number;
  memory_percent: number;
  disk_percent: number;
  network_sent_per_sec: number;
  network_recv_per_sec: number;
}

export interface Alert {
  id: string;
  metric: string;
  message: string;
  severity: AlertSeverity;
  value: number;
  threshold: number;
  created_at: string;
  resolved_at: string | null;
}

export interface AlertThresholds {
  cpu: number;
  memory: number;
  disk: number;
}

export interface StreamPayload {
  system: SystemInfo;
  metrics: SystemMetrics;
  processes: ProcessInfo[];
  active_alerts: Alert[];
  alert_thresholds: AlertThresholds;
  history: HistoryPoint[];
  meta: { process_count?: number };
}

export interface AiDiagnosticsRequest {
  current_metrics: SystemMetrics;
  top_processes: ProcessInfo[];
  active_alerts: Alert[];
}

export interface AiDiagnosticsResponse {
  summary: string;
  likely_causes: string[];
  recommendations: string[];
  risk_level: RiskLevel;
}
