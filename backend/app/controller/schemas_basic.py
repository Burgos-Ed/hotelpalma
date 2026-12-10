"""
DTOs (request/response) de las entidades que SOLO necesitan CRUD básico.

Como solo heredan del comportamiento base (sin lógica extra), van juntas en un
único archivo.

Entidades con lógica propia (Personal, Tarea, Habitacion) tienen su archivo aparte.
"""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict


# ---------- Area ----------
class AreaCreate(BaseModel):
    nombre: str


class AreaUpdate(BaseModel):
    nombre: str | None = None


class AreaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str


# ---------- Cargo ----------
class CargoCreate(BaseModel):
    nombre: str
    lectura: bool = True
    escritura: bool = False


class CargoUpdate(BaseModel):
    nombre: str | None = None
    lectura: bool | None = None
    escritura: bool | None = None


class CargoRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    lectura: bool
    escritura: bool


# ---------- Estado ----------
class EstadoCreate(BaseModel):
    nombre: str


class EstadoUpdate(BaseModel):
    nombre: str | None = None


class EstadoRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
