"""DTOs de Habitación (nuevo esquema: esta_disponible / esta_uso)."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class HabitacionCreate(BaseModel):
    numero: int
    categoria: str = "Sencilla"
    esta_disponible: bool = True
    esta_uso: bool = False


class HabitacionUpdate(BaseModel):
    numero: int | None = None
    categoria: str | None = None
    esta_disponible: bool | None = None
    esta_uso: bool | None = None


class HabitacionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    numero: int
    categoria: str
    esta_disponible: bool
    esta_uso: bool
    # calculados
    tickets_activos: int = 0
    tickets_total: int = 0
    en_trabajo: bool = False
