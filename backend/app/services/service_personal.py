"""
Servicio de Personal/Operarios. Reglas de negocio:
- exige documento (CC) único;
- al crear, genera correo y contraseña automáticamente (la contraseña se devuelve
  una sola vez en claro y se guarda hasheada);
- autenticación (login) verificando hash y emitiendo JWT.
"""
from __future__ import annotations

import random
import unicodedata
from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from app.controller.schemas_personal import (
    LoginResponse,
    PersonalCreate,
    PersonalCreatedRead,
    PersonalRead,
    PersonalUpdate,
)
from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.infra.repository_personal import PersonalRepository
from app.services.base_service import BaseService
from app.services.entities import Personal


def _slug(texto: str) -> str:
    t = unicodedata.normalize("NFD", texto or "").encode("ascii", "ignore").decode()
    return "".join(c for c in t.lower() if c.isalpha()) or "op"


class PersonalService(BaseService[Personal, PersonalCreate, PersonalUpdate]):
    entity_name = "Operario"

    def __init__(self, db: Session):
        self.per_repo = PersonalRepository(db)
        super().__init__(self.per_repo)

    # --- generación de credenciales ---
    def _gen_correo(self, nombre: str, apellidos: str) -> str:
        base = f"{_slug(nombre.split(' ')[0])}.{_slug((apellidos or 'op').split(' ')[0])}"
        correo = f"{base}@hotelpalma.co"
        i = 1
        while self.per_repo.correo_existe(correo):
            i += 1
            correo = f"{base}{i}@hotelpalma.co"
        return correo

    @staticmethod
    def _gen_password(nombre: str, apellidos: str) -> str:
        ini = (nombre[:1] + (apellidos[:2] if apellidos else "xx"))
        return f"{ini.capitalize()}-{random.randint(1000, 9999)}"

    def create_con_credenciales(self, data: PersonalCreate) -> PersonalCreatedRead:
        # documento único
        if self.per_repo.documento_existe(data.documento):
            raise ConflictError(f"Ya existe personal con el documento {data.documento}.")

        correo = self._gen_correo(data.nombre, data.apellidos)
        plano = self._gen_password(data.nombre, data.apellidos)
        payload: dict[str, Any] = data.model_dump()
        payload.update(
            correo=correo,
            contrasena=hash_password(plano),
            fecha_valoracion=date.today(),
        )
        obj = self.repo.create(payload)

        # construir el DTO desde el dict de la entidad + la contraseña en claro
        obj_dict = {c.name: getattr(obj, c.name) for c in obj.__table__.columns}
        obj_dict["contrasena_generada"] = plano
        return PersonalCreatedRead.model_validate(obj_dict)

    # --- hook: validaciones al actualizar ---
    def before_update(self, id: int, payload: dict[str, Any]) -> None:
        if payload.get("contrasena"):
            payload["contrasena"] = hash_password(payload["contrasena"])
        if payload.get("correo"):
            existente = self.per_repo.por_correo(payload["correo"])
            if existente and existente.id != id:
                raise ConflictError("Ese correo ya está en uso por otro operario.")
        if payload.get("documento"):
            otro = self.per_repo.por_documento(payload["documento"])
            if otro and otro.id != id:
                raise ConflictError("Ese documento ya está registrado en otro operario.")

    # --- autenticación ---
    def login(self, correo: str, contrasena: str) -> LoginResponse:
        user = self.per_repo.por_correo(correo)
        if not user or not verify_password(contrasena, user.contrasena):
            raise UnauthorizedError("Correo o contraseña incorrectos.")
        token = create_access_token(subject=user.id, role=user.rol)
        return LoginResponse(access_token=token, usuario=PersonalRead.model_validate(user))
