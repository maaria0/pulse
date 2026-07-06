import logging
from datetime import datetime
from pathlib import Path

import psycopg

from app.domain.models import Alert, AlertSeverity, AlertThresholds

logger = logging.getLogger(__name__)
SCHEMA_PATH = Path(__file__).resolve().parents[2] / "db" / "schema.sql"


class AlertRepository:
    def __init__(self, database_url: str) -> None:
        self.database_url = database_url
        self._alerts: list[Alert] = []
        self._active_by_metric: dict[str, Alert] = {}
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
            logger.warning("PostgreSQL alert storage unavailable; using in-memory alerts: %s", exc)

    def add(self, alert: Alert) -> None:
        self._alerts.append(alert)
        self._active_by_metric[alert.metric] = alert
        if not self._postgres_available:
            return

        try:
            with self._connect() as connection:
                connection.execute(
                    """
                    INSERT INTO alerts (
                        id,
                        metric,
                        message,
                        severity,
                        value,
                        threshold,
                        created_at,
                        resolved_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET
                        message = EXCLUDED.message,
                        value = EXCLUDED.value,
                        threshold = EXCLUDED.threshold,
                        resolved_at = EXCLUDED.resolved_at
                    """,
                    (
                        alert.id,
                        alert.metric,
                        alert.message,
                        alert.severity.value,
                        alert.value,
                        alert.threshold,
                        alert.created_at,
                        alert.resolved_at,
                    ),
                )
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL alert write failed; continuing with in-memory alerts: %s", exc)

    def update(self, alert: Alert) -> None:
        if not self._postgres_available:
            return

        try:
            with self._connect() as connection:
                connection.execute(
                    """
                    UPDATE alerts
                    SET message = %s,
                        value = %s,
                        threshold = %s,
                        resolved_at = %s
                    WHERE id = %s
                    """,
                    (alert.message, alert.value, alert.threshold, alert.resolved_at, alert.id),
                )
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL alert update failed; continuing with in-memory alerts: %s", exc)

    def active_for_metric(self, metric: str) -> Alert | None:
        if self._postgres_available:
            try:
                with self._connect() as connection:
                    row = connection.execute(
                        """
                        SELECT id, metric, message, severity, value, threshold, created_at, resolved_at
                        FROM alerts
                        WHERE metric = %s AND resolved_at IS NULL
                        ORDER BY created_at DESC
                        LIMIT 1
                        """,
                        (metric,),
                    ).fetchone()
                return self._row_to_alert(row) if row else None
            except psycopg.Error as exc:
                self._postgres_available = False
                logger.warning("PostgreSQL active alert lookup failed; continuing with in-memory alerts: %s", exc)
        return self._active_by_metric.get(metric)

    def list(self) -> list[Alert]:
        if self._postgres_available:
            try:
                with self._connect() as connection:
                    rows = connection.execute(
                        """
                        SELECT id, metric, message, severity, value, threshold, created_at, resolved_at
                        FROM alerts
                        ORDER BY created_at DESC
                        """
                    ).fetchall()
                return [self._row_to_alert(row) for row in rows]
            except psycopg.Error as exc:
                self._postgres_available = False
                logger.warning("PostgreSQL alert history read failed; returning in-memory alerts: %s", exc)
        return sorted(self._alerts, key=lambda item: item.created_at, reverse=True)

    def active(self) -> list[Alert]:
        if self._postgres_available:
            try:
                with self._connect() as connection:
                    rows = connection.execute(
                        """
                        SELECT id, metric, message, severity, value, threshold, created_at, resolved_at
                        FROM alerts
                        WHERE resolved_at IS NULL
                        ORDER BY created_at DESC
                        """
                    ).fetchall()
                return [self._row_to_alert(row) for row in rows]
            except psycopg.Error as exc:
                self._postgres_available = False
                logger.warning("PostgreSQL active alert read failed; returning in-memory alerts: %s", exc)
        return sorted(self._active_by_metric.values(), key=lambda item: item.created_at, reverse=True)

    def resolve_metric(self, metric: str, resolved_at: datetime | None = None) -> None:
        self._active_by_metric.pop(metric, None)
        if not self._postgres_available:
            return

        try:
            with self._connect() as connection:
                connection.execute(
                    """
                    UPDATE alerts
                    SET resolved_at = %s
                    WHERE metric = %s AND resolved_at IS NULL
                    """,
                    (resolved_at or datetime.utcnow(), metric),
                )
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL alert resolve failed; continuing with in-memory alerts: %s", exc)

    def thresholds(self) -> AlertThresholds:
        if self._postgres_available:
            try:
                with self._connect() as connection:
                    rows = connection.execute("SELECT metric, value FROM alert_thresholds").fetchall()
                values = {metric: value for metric, value in rows}
                return AlertThresholds(**values)
            except psycopg.Error as exc:
                self._postgres_available = False
                logger.warning("PostgreSQL alert threshold read failed; using defaults: %s", exc)
        return AlertThresholds()

    def update_thresholds(self, thresholds: AlertThresholds) -> None:
        if not self._postgres_available:
            return

        try:
            with self._connect() as connection:
                for metric, value in thresholds.model_dump().items():
                    connection.execute(
                        """
                        INSERT INTO alert_thresholds (metric, value)
                        VALUES (%s, %s)
                        ON CONFLICT (metric) DO UPDATE SET value = EXCLUDED.value
                        """,
                        (metric, value),
                    )
        except psycopg.Error as exc:
            self._postgres_available = False
            logger.warning("PostgreSQL alert threshold write failed; continuing with in-memory thresholds: %s", exc)

    @staticmethod
    def _row_to_alert(row: tuple) -> Alert:
        id_, metric, message, severity, value, threshold, created_at, resolved_at = row
        return Alert(
            id=id_,
            metric=metric,
            message=message,
            severity=AlertSeverity(severity),
            value=value,
            threshold=threshold,
            created_at=created_at if isinstance(created_at, datetime) else datetime.fromisoformat(created_at),
            resolved_at=resolved_at if isinstance(resolved_at, datetime) or resolved_at is None else datetime.fromisoformat(resolved_at),
        )
