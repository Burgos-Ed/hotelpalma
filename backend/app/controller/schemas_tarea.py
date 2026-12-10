"""DTOs de Tarea (nuevo esquema: estados por catálogo, tiempos DATETIME, comentarios)."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TareaCreate(BaseModel):
    titulo: str
    prioridad: str = "Media"
    descripcion: str = ""
    id_habitacion: int
    id_area: int | None = None
    fecha_limite: datetime | None = None
    tiempo_esperado: int | None = None   # minutos estimados
    estado: str = "Pendiente"            # nombre del estado inicial
    personas: list[int] = []             # ids de personal asignado


class TareaUpdate(BaseModel):
    titulo: str | None = None
    prioridad: str | None = None
    descripcion: str | None = None
    id_habitacion: int | None = None
    id_area: int | None = None
    fecha_limite: datetime | None = None
    tiempo_esperado: int | None = None
    estado: str | None = None            # nombre del estado
    personas: list[int] | None = None


class PersonaMini(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    apellidos: str


class TareaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    titulo: str
    prioridad: str
    descripcion: str
    id_estado: int
    id_habitacion: int
    id_area: int | None = None
    fecha_creacion: datetime | None = None
    fecha_inicio: datetime | None = None
    fecha_finalizacion: datetime | None = None
    fecha_limite: datetime | None = None
    tiempo_esperado: int | None = None
    # campos calculados (rellenados por el servicio)
    estado: str = ""
    personas: list[PersonaMini] = []
    minutos_ejecucion: int | None = None
    tiempo_ejecucion_str: str = "—"
    minutos_hasta_inicio: int | None = None
    tiempo_hasta_inicio_str: str = "—"


class CambiarEstadoRequest(BaseModel):
    estado: str


class RechazarRequest(BaseModel):
    observaciones: str = ""


class SugerenciaRequest(BaseModel):
    id_area: int | None = None
    prioridad: str = "Media"
    cantidad: int = 1
    nivel_min: int = 1
    nivel_max: int = 5


class CandidatoRead(BaseModel):
    id: int
    nombre: str
    apellidos: str
    nivel_competencia: int
    carga_actual: int
    puntaje: float
    sugerido: bool


# ---------- Comentarios ----------
class ComentarioCreate(BaseModel):
    comentario: str
    id_persona: int | None = None


class ComentarioUpdate(BaseModel):
    comentario: str
    id_persona: int | None = None


class ComentarioRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    id_tarea: int
    id_persona: int | None = None
    autor: str
    rol: str
    comentario: str
    fecha: datetime | None = None
