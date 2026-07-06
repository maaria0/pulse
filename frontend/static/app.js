const state = {
  data: null,
  error: null,
  status: "connecting",
  view: "dashboard",
  search: "",
  thresholdDraft: null,
  thresholdSaving: false,
  thresholdStatus: null,
  thresholdError: null,
  ai: { loading: false, error: null, result: null },
  aiQuestion: { text: "", loading: false, error: null, answer: null },
};

const content = document.querySelector("#content");
const pageTitle = document.querySelector("#page-title");
const pageSubtitle = document.querySelector("#page-subtitle");
const navItems = Array.from(document.querySelectorAll(".nav-item"));
const processSearch = document.querySelector("#process-search");

const pct = (value) => (Number.isFinite(value) ? `${value.toFixed(1)}%` : "--");
const bytes = (value) => {
  if (!Number.isFinite(value)) return "--";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = value;
  let unitIndex = 0;
  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }
  return `${amount.toFixed(amount >= 10 ? 1 : 2)} ${units[unitIndex]}`;
};
const rate = (value) => `${bytes(value)}/s`;
const topBy = (items, key) => [...items].sort((a, b) => b[key] - a[key]).slice(0, 5);
const clamp = (value, min = 0, max = 100) => Math.min(Math.max(value, min), max);

function setView(view) {
  state.view = view;
  navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  render();
}

navItems.forEach((item) => item.addEventListener("click", () => setView(item.dataset.view)));
processSearch?.addEventListener("input", (event) => {
  state.search = event.target.value;
  render();
});

function connectStream() {
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const socket = new WebSocket(`${protocol}://${window.location.host}/ws/system`);

  socket.addEventListener("open", () => {
    state.status = "live";
    state.error = null;
    render();
  });

  socket.addEventListener("message", (event) => {
    state.data = JSON.parse(event.data);
    state.error = null;
    render();
  });

  socket.addEventListener("error", () => {
    state.error = "Live stream connection failed.";
    render();
  });

  socket.addEventListener("close", () => {
    state.status = "closed";
    render();
    setTimeout(connectStream, 2500);
  });
}

function render() {
  // status badge removed; render main content

  const hostname = state.data?.system?.hostname ?? "Waiting for telemetry";
  const titles = {
    dashboard: ["Live System Dashboard", hostname],
    processes: ["Processes", ""],
    alerts: ["Alerts", "Threshold events generated from CPU, memory, and disk usage."],
    system: ["System Information", "Host, operating system, and hardware overview."],
    ai: ["AI Insights", "Generate diagnostics from current metrics, processes, and alerts."],
  };
  pageTitle.textContent = titles[state.view][0];
  pageSubtitle.textContent = titles[state.view][1];

  if (state.error) {
    content.innerHTML = `<div class="empty-state">${state.error} Check that Postgres is running and the backend can connect.</div>`;
    return;
  }

  if (!state.data) {
    content.innerHTML = '<div class="empty-state">Loading Pulse telemetry...</div>';
    return;
  }

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && content.contains(selection.anchorNode)) {
    // Skip this refresh so an in-progress text selection (e.g. copying) isn't wiped out
    // by the periodic websocket-driven re-render. Resumes once the selection is cleared.
    return;
  }

  const views = {
    dashboard: renderDashboard,
    processes: renderProcesses,
    alerts: renderAlerts,
    system: renderSystem,
    ai: renderAiInsights,
  };

  const focused = document.activeElement;
  const focusedId = focused && content.contains(focused) ? focused.id : null;
  const focusedSelection =
    focusedId && typeof focused.selectionStart === "number" ? [focused.selectionStart, focused.selectionEnd] : null;

  content.innerHTML = views[state.view]();
  wireView();

  if (focusedId) {
    const restored = document.getElementById(focusedId);
    if (restored) {
      restored.focus();
      if (focusedSelection && typeof restored.setSelectionRange === "function") {
        restored.setSelectionRange(focusedSelection[0], focusedSelection[1]);
      }
    }
  }
}

function wireView() {
  if (state.view === "alerts") {
    document.querySelector("#save-thresholds")?.addEventListener("click", saveThresholds);
    ["cpu", "memory", "disk"].forEach((metric) => {
      document.querySelector(`#threshold-${metric}`)?.addEventListener("input", (event) => {
        state.thresholdDraft[metric] = event.target.value;
      });
    });
  }
  if (state.view === "ai") {
    document.querySelector("#analyze-btn")?.addEventListener("click", runAiAnalysis);
    document.querySelector("#ask-btn")?.addEventListener("click", askAiQuestion);
    const questionInput = document.querySelector("#ai-question");
    questionInput?.addEventListener("input", (event) => {
      state.aiQuestion.text = event.target.value;
    });
    questionInput?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        askAiQuestion();
      }
    });
  }
}

async function saveThresholds() {
  const draft = state.thresholdDraft;
  state.thresholdSaving = true;
  state.thresholdError = null;
  state.thresholdStatus = null;
  render();
  try {
    const response = await fetch("/api/alerts/thresholds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cpu: Number(draft.cpu),
        memory: Number(draft.memory),
        disk: Number(draft.disk),
      }),
    });
    if (!response.ok) throw new Error("Failed to save thresholds.");
    state.thresholdStatus = "Thresholds saved.";
  } catch (error) {
    state.thresholdError = error.message;
  } finally {
    state.thresholdSaving = false;
    render();
  }
}

async function runAiAnalysis() {
  if (!state.data) return;
  state.ai.loading = true;
  state.ai.error = null;
  render();
  try {
    const response = await fetch("/api/ai/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_metrics: state.data.metrics,
        top_processes: (state.data.processes ?? []).slice(0, 5),
        active_alerts: state.data.active_alerts ?? [],
        history: (state.data.history ?? []).slice(-10),
      }),
    });
    if (!response.ok) throw new Error("AI analysis failed.");
    state.ai.result = await response.json();
  } catch (error) {
    state.ai.error = error.message;
  } finally {
    state.ai.loading = false;
    render();
  }
}

async function askAiQuestion() {
  const question = state.aiQuestion.text.trim();
  if (!state.data || !question) return;
  state.aiQuestion.loading = true;
  state.aiQuestion.error = null;
  render();
  try {
    const response = await fetch("/api/ai/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_metrics: state.data.metrics,
        top_processes: (state.data.processes ?? []).slice(0, 5),
        active_alerts: state.data.active_alerts ?? [],
        history: (state.data.history ?? []).slice(-10),
        question,
      }),
    });
    if (!response.ok) throw new Error("AI question failed.");
    const result = await response.json();
    state.aiQuestion.answer = result.answer;
  } catch (error) {
    state.aiQuestion.error = error.message;
  } finally {
    state.aiQuestion.loading = false;
    render();
  }
}

function renderDashboard() {
  const metrics = state.data.metrics;
  const processes = filteredProcesses(state.data.processes ?? []);
  const topCpu = topBy(processes, "cpu_percent");
  const topMemory = topBy(processes, "memory_percent");
  const history = state.data.history ?? [];
  const networkReceive = metrics.network.recv_per_sec;
  const networkSend = metrics.network.sent_per_sec;

  return `
    <div class="dashboard-grid">
      <div class="dashboard-column">
        <div class="metric-stack">
          ${metricDonutCard("CPU load", pct(metrics.cpu.usage_percent), "Total processor usage", metrics.cpu.usage_percent, "#5362df")}
          ${metricDonutCard("Memory used", pct(metrics.memory.usage_percent), `${pct(metrics.swap.usage_percent)} swap usage`, metrics.memory.usage_percent, "#f47c69")}
        </div>
        ${trendCard("Disk activity", history, "disk_percent")}
      </div>

      <div class="dashboard-column">
        ${processBars("Top CPU processes", topCpu, "cpu_percent")}
        ${processBars("Top memory processes", topMemory, "memory_percent")}
      </div>

      <div class="dashboard-column">
        ${miniLegendCard("Resource mix", [
          ["CPU", metrics.cpu.usage_percent, "blue"],
          ["Memory", metrics.memory.usage_percent, "orange"],
          ["Disk", metrics.disk.usage_percent, "blue"],
        ])}
        <div class="card">
          <div class="section-title">Live network</div>
          <div class="wave-card">
            ${sparklineSvg(history.map((point) => point.network_recv_per_sec), "#6472f1", 64)}
            <div class="row-between"><span class="muted">Received</span><strong>${rate(networkReceive)}</strong></div>
          </div>
          <div class="wave-card">
            ${sparklineSvg(history.map((point) => point.network_sent_per_sec), "#f47c69", 64)}
            <div class="row-between"><span class="muted">Sent</span><strong>${rate(networkSend)}</strong></div>
          </div>
        </div>
        <div class="grid two">
          ${miniMetric("Processes", String(state.data.meta.process_count ?? 0), "Observed")}
          ${miniMetric("Alerts", String(state.data.active_alerts.length), "Active")}
        </div>
      </div>
    </div>
  `;
}

function renderProcesses() {
  const processes = filteredProcesses(state.data.processes ?? []);
  const rows = processes
    .sort((a, b) => b.cpu_percent - a.cpu_percent)
    .map(
      (process) => `
        <tr>
          <td>${process.pid}</td>
          <td><strong>${process.name}</strong></td>
          <td>${process.status}</td>
          <td>${pct(process.cpu_percent)}</td>
          <td>${pct(process.memory_percent)}</td>
          <td>${process.thread_count}</td>
          <td>${process.start_time ? new Date(process.start_time).toLocaleString() : "n/a"}</td>
        </tr>
      `,
    )
    .join("");

  return `
    ${state.search ? `<div class="empty-state" style="margin-bottom:16px">Showing ${processes.length} matching processes for "${escapeHtml(state.search)}".</div>` : ""}
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>PID</th><th>Name</th><th>Status</th><th>CPU</th><th>Memory</th><th>Threads</th><th>Started</th></tr>
        </thead>
        <tbody>${rows || `<tr><td colspan="7">No processes match the current search.</td></tr>`}</tbody>
      </table>
    </div>
  `;
}

function renderAlerts() {
  const alerts = state.data.active_alerts ?? [];
  const thresholds = state.data.alert_thresholds ?? { cpu: 90, memory: 90, disk: 90 };
  if (!state.thresholdDraft) {
    state.thresholdDraft = { ...thresholds };
  }
  const draft = state.thresholdDraft;

  const listHtml = alerts.length
    ? `
      <div class="list">
        ${alerts
          .map(
            (alert) => `
              <div class="card">
                <div class="row-between">
                  <strong>${alert.message}</strong>
                  <span class="status danger">Active</span>
                </div>
                <p class="muted">${alert.metric.toUpperCase()} ${pct(alert.value)} exceeded ${pct(alert.threshold)} at ${new Date(alert.created_at).toLocaleString()}</p>
              </div>
            `,
          )
          .join("")}
      </div>
    `
    : '<div class="empty-state">No active threshold breaches.</div>';

  return `
    <div class="card" style="margin-bottom:16px">
      <div class="section-title">Alert thresholds</div>
      <p class="muted" style="margin-top:4px">Set the usage percentage that triggers an alert for each metric.</p>
      <div class="threshold-grid">
        <label class="field">
          <span>CPU %</span>
          <input type="number" min="1" max="100" id="threshold-cpu" value="${draft.cpu}" />
        </label>
        <label class="field">
          <span>Memory %</span>
          <input type="number" min="1" max="100" id="threshold-memory" value="${draft.memory}" />
        </label>
        <label class="field">
          <span>Disk %</span>
          <input type="number" min="1" max="100" id="threshold-disk" value="${draft.disk}" />
        </label>
      </div>
      <button class="primary-button" id="save-thresholds" ${state.thresholdSaving ? "disabled" : ""}>
        ${state.thresholdSaving ? "Saving..." : "Save thresholds"}
      </button>
      ${state.thresholdError ? `<div class="field-error">${state.thresholdError}</div>` : ""}
      ${state.thresholdStatus && !state.thresholdError ? `<div class="muted" style="margin-top:8px">${state.thresholdStatus}</div>` : ""}
    </div>
    ${listHtml}
  `;
}

function renderAiInsights() {
  const result = state.ai.result;
  return `
    <div class="row-between" style="margin-bottom:16px">
      <p class="muted" style="font-size:13px">Run an analysis using the current live telemetry snapshot.</p>
      <button class="primary-button" id="analyze-btn" ${state.ai.loading || !state.data ? "disabled" : ""}>
        ${state.ai.loading ? "Analyzing..." : "Analyze system"}
      </button>
    </div>
    ${state.ai.error ? `<div class="empty-state" style="margin-bottom:16px">${state.ai.error}</div>` : ""}
    <div class="grid two">
      <div class="card insight-card">
        <div class="section-title">Summary</div>
        <p style="margin-top:12px">${result?.summary ?? "Run an analysis when live telemetry is available."}</p>
        <div class="section-title" style="margin-top:16px">Likely causes</div>
        <div class="list" style="margin-top:8px">
          ${(result?.likely_causes ?? []).map((item) => `<div class="list-row">${escapeHtml(item)}</div>`).join("") || '<div class="muted">No data yet.</div>'}
        </div>
      </div>
      <div class="card insight-card">
        <div class="section-title">Risk assessment</div>
        <div class="risk-value" style="text-transform:capitalize">${result?.risk_level ?? "Pending"}</div>
        <div class="section-title" style="margin-top:16px">Recommendations</div>
        <div class="list" style="margin-top:8px">
          ${(result?.recommendations ?? []).map((item) => `<div class="list-row">${escapeHtml(item)}</div>`).join("") || '<div class="muted">No data yet.</div>'}
        </div>
      </div>
    </div>

    <div class="card insight-card" style="margin-top:16px">
      <div class="section-title">Ask a question</div>
      <p class="muted" style="margin-top:4px">e.g. "why is memory so high compared to CPU load?"</p>
      <div class="ask-row">
        <input
          type="text"
          id="ai-question"
          placeholder="Ask about the current telemetry..."
          value="${escapeHtml(state.aiQuestion.text)}"
          ${!state.data ? "disabled" : ""}
        />
        <button class="primary-button" id="ask-btn" ${state.aiQuestion.loading || !state.data ? "disabled" : ""}>
          ${state.aiQuestion.loading ? "Asking..." : "Ask"}
        </button>
      </div>
      ${state.aiQuestion.error ? `<div class="field-error">${state.aiQuestion.error}</div>` : ""}
      ${state.aiQuestion.answer ? `<p style="margin-top:12px">${escapeHtml(state.aiQuestion.answer)}</p>` : ""}
    </div>
  `;
}

function renderSystem() {
  const system = state.data.system;
  const metrics = state.data.metrics;
  return `
    <div class="grid cards">
      ${metricCard("Hostname", system.hostname, "Current monitored host")}
      ${metricCard("Operating System", system.os_name, system.architecture)}
      ${metricCard("CPU Count", String(system.cpu_count), "Logical cores")}
      ${metricCard("Boot Time", new Date(system.boot_time).toLocaleDateString(), new Date(system.boot_time).toLocaleTimeString())}
    </div>
    <div class="grid two" style="margin-top:16px">
      <div class="card">
        <div class="section-title">Memory</div>
        ${infoRow("Total", bytes(metrics.memory.total))}
        ${infoRow("Available", bytes(metrics.memory.available))}
        ${infoRow("Usage", pct(metrics.memory.usage_percent))}
      </div>
      <div class="card">
        <div class="section-title">Disk</div>
        ${infoRow("Total", bytes(metrics.disk.total))}
        ${infoRow("Free", bytes(metrics.disk.free))}
        ${infoRow("Usage", pct(metrics.disk.usage_percent))}
      </div>
    </div>
  `;
}

function metricCard(label, value, detail, icon = null, tone = "blue", progress = 0) {
  return `
    <div class="card compact-card">
      <div class="stat-row">
        ${icon ? `<div class="stat-icon ${tone}">${icon}</div>` : ""}
        <div>
          <div class="metric-label">${label}</div>
          <div class="metric-value">${value}</div>
          <div class="metric-detail">${detail ?? ""}</div>
        </div>
      </div>
      <div class="mini-progress"><div class="mini-progress-fill" style="width:${clamp(progress)}%"></div></div>
    </div>
  `;
}

function miniMetric(label, value, detail) {
  return `
    <div class="card compact-card">
      <div class="metric-label">${label}</div>
      <div class="metric-value">${value}</div>
      <div class="metric-detail">${detail}</div>
    </div>
  `;
}

function trendCard(title, history, key) {
  const cpu = history.map((point) => point.cpu_percent);
  const selected = history.map((point) => point[key]);
  return `
    <div class="card">
      <div class="row-between">
        <div class="section-title">${title}</div>
        <span class="status good">${state.status}</span>
      </div>
      <div class="chart-shell">
        ${dualLineSvg(cpu, selected)}
      </div>
    </div>
  `;
}

function processBars(title, processes, key) {
  const rows = processes.length ? processes : [{ name: "Waiting for data", [key]: 0 }];
  return `
    <div class="card">
      <div class="section-title" style="margin-bottom:14px">${title}</div>
      <div class="list">
        ${rows
          .map(
            (process, index) => `
              <div class="list-row">
                <div class="row-between"><strong>${process.name}</strong><span class="muted">${pct(process[key])}</span></div>
                <div class="bar"><div class="bar-fill ${index % 2 ? "orange" : ""}" style="width:${clamp(process[key])}%"></div></div>
              </div>
            `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function miniLegendCard(title, items) {
  return `
    <div class="card">
      <div class="section-title" style="margin-bottom:14px">${title}</div>
      <div class="list">
        ${items
          .map(
            ([label, value, tone]) => `
              <div class="list-row">
                <div class="row-between"><strong>${label}</strong><span class="muted">${pct(value)}</span></div>
                <div class="bar"><div class="bar-fill ${tone === "orange" ? "orange" : ""}" style="width:${clamp(value)}%"></div></div>
              </div>
            `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function metricDonutCard(label, value, detail, percent, color) {
  return `
    <div class="card compact-card">
      <div class="stat-row">
        ${smallDonutSvg(percent, color)}
        <div>
          <div class="metric-label">${label}</div>
          <div class="metric-value">${value}</div>
          <div class="metric-detail">${detail ?? ""}</div>
        </div>
      </div>
    </div>
  `;
}

function smallDonutSvg(percent, color) {
  const size = 42;
  const center = size / 2;
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamp(percent) / 100) * circumference;
  return `
    <svg class="chart-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="#eef0fb" stroke-width="6" />
      <circle cx="${center}" cy="${center}" r="${radius}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" transform="rotate(-90 ${center} ${center})" />
    </svg>
  `;
}

function sparklineSvg(values, color, height = 96) {
  const points = normalizePoints(values, 260, height - 18, 9);
  const path = pointsToPath(points);
  const fillPath = `${path} L ${points.at(-1)?.[0] ?? 260} ${height - 8} L ${points[0]?.[0] ?? 0} ${height - 8} Z`;
  return `
    <svg class="chart-svg" viewBox="0 0 260 ${height}" aria-hidden="true">
      <path d="${fillPath}" fill="${color}" opacity="0.13"></path>
      <path d="${path}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>
  `;
}

function dualLineSvg(primary, secondary) {
  const width = 330;
  const height = 158;
  const primaryPoints = normalizePoints(primary, width, height - 28, 14);
  const secondaryPoints = normalizePoints(secondary, width, height - 28, 14);
  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <path d="M 0 130 C 60 104, 105 150, 166 116 S 280 92, 330 112" fill="none" stroke="#eef0fb" stroke-width="2"></path>
      <path d="${pointsToPath(primaryPoints)}" fill="none" stroke="#6472f1" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path>
      <path d="${pointsToPath(secondaryPoints)}" fill="none" stroke="#f47c69" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>
  `;
}

function normalizePoints(values, width, height, pad) {
  const fallback = [22, 31, 28, 42, 38, 54, 47, 63, 52, 74, 66, 58];
  const source = values.length > 1 ? values.slice(-24) : fallback;
  const max = Math.max(...source, 1);
  const min = Math.min(...source, 0);
  const range = Math.max(max - min, 1);
  return source.map((value, index) => {
    const x = source.length === 1 ? width / 2 : (index / (source.length - 1)) * width;
    const y = pad + (1 - (value - min) / range) * (height - pad);
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  });
}

function pointsToPath(points) {
  if (!points.length) return "";
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
}

function filteredProcesses(processes) {
  const query = state.search.trim().toLowerCase();
  if (!query) return [...processes];
  return processes.filter((process) => {
    return [process.pid, process.name, process.status].some((value) => String(value).toLowerCase().includes(query));
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function processList(title, processes, key) {
  return `
    <div class="card">
      <div class="section-title" style="margin-bottom:12px">${title}</div>
      <div class="list">
        ${processes
          .map(
            (process) => `
              <div class="list-row">
                <div class="row-between"><strong>${process.name}</strong><span class="muted">${pct(process[key])}</span></div>
                <div class="bar"><div class="bar-fill" style="width:${Math.min(process[key], 100)}%"></div></div>
              </div>
            `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function infoRow(label, value) {
  return `<div class="row-between" style="margin-top:12px"><span class="muted">${label}</span><strong>${value}</strong></div>`;
}

render();
connectStream();
