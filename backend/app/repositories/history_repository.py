import logging
from collections import deque
from datetime import datetime
from pathlib import Path

import psycopg

from app.domain.models import HistoryPoint, SystemMetrics

logger = logging.getLogger(__name__)
SCHEMA_PATH = Path(__file__).resolve().parents[2] / "db" / "schema.sql"


class MetricsHistoryRepository:
    def __init__(self, database_url: str, history_limit: int = 600) -> None:
        self.database_url = database_url
        self.history_limit = history_limit
        self._points: deque[HistoryPoint] = deque(maxlen=history_limit)
        self._postgres_available = False
        self.ensure_schema()

    @property
    def storage_mode(self) -> str:
        return "postgres" if self._postgres_available else "memory"

    def _connect(self) -> psycopg.Connection:
        return psycopg.connect(self.database_url, connect_timeout=1)

    def ensure_schema(self) -> None:
        try:
            with self._connect() as connection:
                connection.execute(SCHEMA_PATH.read_text(encoding="utf-8"))
            self._postgres_available = True
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL metric history unavailable; using in-memory history queue: %s", exc)

    def add(self, metrics: SystemMetrics) -> HistoryPoint:
        point = HistoryPoint(
            timestamp=metrics.timestamp,
            cpu_percent=metrics.cpu.usage_percent,
            memory_percent=metrics.memory.usage_percent,
            disk_percent=metrics.disk.usage_percent,
            network_sent_per_sec=metrics.network.sent_per_sec,
            network_recv_per_sec=metrics.network.recv_per_sec,
        )
        self._points.append(point)
        if not self._postgres_available:
            return point

        try:
            with self._connect() as connection:
                connection.execute(
                    """
                    INSERT INTO metric_history (
                        recorded_at,
                        cpu_percent,
                        memory_percent,
                        disk_percent,
                        network_sent_per_sec,
                        network_recv_per_sec
                    )
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        point.timestamp,
                        point.cpu_percent,
                        point.memory_percent,
                        point.disk_percent,
                        point.network_sent_per_sec,
                        point.network_recv_per_sec,
                    ),
                )
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL metric history write failed; continuing with in-memory history queue: %s", exc)
        return point

    def list(self, limit: int | None = None) -> list[HistoryPoint]:
        row_limit = limit or self.history_limit
        if not self._postgres_available:
            return list(self._points)[-row_limit:]

        try:
            with self._connect() as connection:
                rows = connection.execute(
                    """
                    SELECT
                        recorded_at,
                        cpu_percent,
                        memory_percent,
                        disk_percent,
                        network_sent_per_sec,
                        network_recv_per_sec
                    FROM metric_history
                    ORDER BY recorded_at DESC
                    LIMIT %s
                    """,
                    (row_limit,),
                ).fetchall()

            return [
                HistoryPoint(
                    timestamp=recorded_at if isinstance(recorded_at, datetime) else datetime.fromisoformat(recorded_at),
                    cpu_percent=cpu_percent,
                    memory_percent=memory_percent,
                    disk_percent=disk_percent,
                    network_sent_per_sec=network_sent_per_sec,
                    network_recv_per_sec=network_recv_per_sec,
                )
                for recorded_at, cpu_percent, memory_percent, disk_percent, network_sent_per_sec, network_recv_per_sec in reversed(rows)
            ]
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL metric history read failed; returning in-memory history queue: %s", exc)
            return list(self._points)[-row_limit:]
