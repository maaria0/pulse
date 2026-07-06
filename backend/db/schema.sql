CREATE TABLE IF NOT EXISTS metric_history (
    id BIGSERIAL PRIMARY KEY,
    recorded_at TIMESTAMPTZ NOT NULL,
    cpu_percent DOUBLE PRECISION NOT NULL,
    memory_percent DOUBLE PRECISION NOT NULL,
    disk_percent DOUBLE PRECISION NOT NULL,
    network_sent_per_sec DOUBLE PRECISION NOT NULL,
    network_recv_per_sec DOUBLE PRECISION NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_metric_history_recorded_at
ON metric_history (recorded_at DESC);

CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    metric TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL,
    value DOUBLE PRECISION NOT NULL,
    threshold DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_metric_active
ON alerts (metric, resolved_at);

CREATE INDEX IF NOT EXISTS idx_alerts_created_at
ON alerts (created_at DESC);

CREATE TABLE IF NOT EXISTS alert_thresholds (
    metric TEXT PRIMARY KEY,
    value DOUBLE PRECISION NOT NULL CHECK (value >= 1 AND value <= 100)
);

INSERT INTO alert_thresholds (metric, value)
VALUES
    ('cpu', 90),
    ('memory', 90),
    ('disk', 90)
ON CONFLICT (metric) DO NOTHING;
