"""
Utilidades de cálculo de tiempo (capa CORE).

Calcula duraciones exactas en horas y minutos entre dos instantes, y las
formatea de forma legible ("2 h 35 min"). Se usa para medir cuánto tardó una
tarea en iniciarse, completarse, etc.
"""
from __future__ import annotations

from datetime import datetime, timezone


def _aware(dt: datetime) -> datetime:
    """Garantiza que el datetime tenga zona horaria (UTC si no la tiene)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def minutos_entre(inicio: datetime | None, fin: datetime | None) -> int | None:
    """Minutos enteros entre dos instantes. None si falta alguno."""
    if inicio is None or fin is None:
        return None
    delta = _aware(fin) - _aware(inicio)
    return int(delta.total_seconds() // 60)


def desglosar_hm(total_minutos: int | None) -> dict | None:
    """Convierte minutos totales en {horas, minutos, total_minutos}."""
    if total_minutos is None:
        return None
    horas = total_minutos // 60
    minutos = total_minutos % 60
    return {"horas": horas, "minutos": minutos, "total_minutos": total_minutos}


def formato_hm(total_minutos: int | None) -> str:
    """Formatea minutos como texto legible: '2 h 35 min', '45 min', '3 h'."""
    if total_minutos is None:
        return "—"
    if total_minutos < 0:
        total_minutos = 0
    horas = total_minutos // 60
    minutos = total_minutos % 60
    if horas and minutos:
        return f"{horas} h {minutos} min"
    if horas:
        return f"{horas} h"
    return f"{minutos} min"
