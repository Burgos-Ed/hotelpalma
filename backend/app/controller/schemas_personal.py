"""DTOs de Personal/Operarios. Ahora exige `documento` (CC)."""
from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict


class PersonalCreate(BaseModel):
    documento: str                       # CC / número de identificación (obligatorio)
    nombre: str
    apellidos: str = ""
    nivel_competencia: int = 1
    id_area: int | None = None
    id_cargo: int | None = None
    rol: str = "operativo"               # admin | supervisor | operativo
    # correo y contraseña NO se piden: se generan automáticamente.


class PersonalUpdate(BaseModel):
    documento: str | None = None
    nombre: str | None = None
    apellidos: str | None = None
    nivel_competencia: int | None = None
    id_area: int | None = None
    id_cargo: int | None = None
    rol: str | None = None
    correo: str | None = None
    contrasena: str | None = None        # si viene, se re-hashea


class PersonalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    documento: str
    nombre: str
    apellidos: str
    correo: str
    nivel_competencia: int
    fecha_valoracion: date | None = None
    rol: str
    id_area: int | None = None
    id_cargo: int | None = None


class PersonalCreatedRead(PersonalRead):
    """Respuesta al crear: incluye la contraseña en claro generada (solo esta vez)."""
    contrasena_generada: str


# ---------- Login ----------
class LoginRequest(BaseModel):
    correo: str
    contrasena: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: PersonalRead
