"""
Clase base genérica de servicio (capa SERVICES).

Contiene la lógica de negocio CRUD genérica. Se apoya en un BaseRepository.
Todos los servicios concretos heredan de esta clase. Si una entidad solo necesita
CRUD, se usa BaseService directamente con su repositorio.

Convierte "no encontrado" en NotFoundError (excepción de dominio), de forma que
el controlador no tenga que repetir esa comprobación.
"""
from __future__ import annotations

from typing import Any, Generic, TypeVar

from pydantic import BaseModel

from app.core.exceptions import NotFoundError
from app.infra.base_repository import BaseRepository

TEntity = TypeVar("TEntity")
TCreate = TypeVar("TCreate", bound=BaseModel)
TUpdate = TypeVar("TUpdate", bound=BaseModel)


class BaseService(Generic[TEntity, TCreate, TUpdate]):
    """Lógica de negocio CRUD genérica sobre una entidad."""

    #: Nombre legible de la entidad, para los mensajes de error.
    entity_name: str = "Registro"

    def __init__(self, repository: BaseRepository[TEntity]):
        self.repo = repository

    # ---- Lectura ----
    def get(self, id: int) -> TEntity:
        obj = self.repo.get(id)
        if obj is None:
            raise NotFoundError(f"{self.entity_name} con id {id} no encontrado.")
        return obj

    def list(self, skip: int = 0, limit: int = 100) -> list[TEntity]:
        return self.repo.list(skip=skip, limit=limit)

    # ---- Escritura ----
    def create(self, data: TCreate) -> TEntity:
        payload = self._to_dict(data)
        self.before_create(payload)
        return self.repo.create(payload)

    def update(self, id: int, data: TUpdate) -> TEntity:
        self.get(id)  # valida existencia -> NotFoundError si no
        payload = self._to_dict(data, exclude_unset=True)
        self.before_update(id, payload)
        return self.repo.update(id, payload)

    def delete(self, id: int) -> None:
        self.get(id)  # valida existencia
        self.before_delete(id)
        self.repo.delete(id)

    # ---- Hooks para que las subclases extiendan sin reescribir el CRUD ----
    def before_create(self, payload: dict[str, Any]) -> None:
        """Validaciones/transformaciones antes de insertar."""

    def before_update(self, id: int, payload: dict[str, Any]) -> None:
        """Validaciones/transformaciones antes de actualizar."""

    def before_delete(self, id: int) -> None:
        """Reglas antes de eliminar (p. ej. integridad referencial)."""

    # ---- util ----
    @staticmethod
    def _to_dict(data: BaseModel, exclude_unset: bool = False) -> dict[str, Any]:
        return data.model_dump(exclude_unset=exclude_unset)
