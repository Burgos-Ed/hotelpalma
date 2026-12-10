"""
Interfaces (contratos) genéricas entre capas.

- IRepository[T]  -> contrato de la capa infra (acceso a datos)
- IService[...]   -> contrato de la capa services (lógica de negocio)

Se usan TypeVars para que el CRUD genérico funcione con cualquier entidad/esquema.
"""
from __future__ import annotations

from typing import Generic, Protocol, TypeVar, runtime_checkable

# Entidad ORM (modelo SQLAlchemy)
TEntity = TypeVar("TEntity")
# Esquemas Pydantic de entrada/salida
TCreate = TypeVar("TCreate")
TUpdate = TypeVar("TUpdate")


@runtime_checkable
class IRepository(Protocol, Generic[TEntity]):
    """Contrato de un repositorio CRUD sobre una entidad."""

    def get(self, id: int) -> TEntity | None: ...
    def list(self, skip: int = 0, limit: int = 100) -> list[TEntity]: ...
    def create(self, data: dict) -> TEntity: ...
    def update(self, id: int, data: dict) -> TEntity | None: ...
    def delete(self, id: int) -> bool: ...


@runtime_checkable
class IService(Protocol, Generic[TEntity, TCreate, TUpdate]):
    """Contrato de un servicio CRUD (lógica de negocio sobre una entidad)."""

    def get(self, id: int) -> TEntity: ...
    def list(self, skip: int = 0, limit: int = 100) -> list[TEntity]: ...
    def create(self, data: TCreate) -> TEntity: ...
    def update(self, id: int, data: TUpdate) -> TEntity: ...
    def delete(self, id: int) -> None: ...
