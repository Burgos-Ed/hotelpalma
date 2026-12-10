"""
Clase base genérica de repositorio.

Implementa el CRUD completo contra la base de datos usando SQLAlchemy.
TODOS los repositorios concretos heredan de esta clase. Si una entidad solo
necesita CRUD, no hace falta escribir nada: se instancia BaseRepository con su modelo.
"""
from __future__ import annotations

from typing import Generic, Type, TypeVar

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import Base

TEntity = TypeVar("TEntity", bound=Base)


class BaseRepository(Generic[TEntity]):
    """CRUD genérico sobre una entidad SQLAlchemy."""

    def __init__(self, model: Type[TEntity], db: Session):
        self.model = model
        self.db = db

    # ---- Lectura ----
    def get(self, id: int) -> TEntity | None:
        return self.db.get(self.model, id)

    def list(self, skip: int = 0, limit: int = 100) -> list[TEntity]:
        stmt = select(self.model).offset(skip).limit(limit)
        return list(self.db.execute(stmt).scalars().all())

    def find_by(self, **filters) -> list[TEntity]:
        """Filtro genérico por igualdad de columnas: find_by(area='Limpieza')."""
        stmt = select(self.model)
        for field, value in filters.items():
            stmt = stmt.where(getattr(self.model, field) == value)
        return list(self.db.execute(stmt).scalars().all())

    def first_by(self, **filters) -> TEntity | None:
        results = self.find_by(**filters)
        return results[0] if results else None

    # ---- Escritura ----
    def create(self, data: dict) -> TEntity:
        obj = self.model(**data)
        self.db.add(obj)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def update(self, id: int, data: dict) -> TEntity | None:
        obj = self.get(id)
        if obj is None:
            return None
        for field, value in data.items():
            setattr(obj, field, value)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def delete(self, id: int) -> bool:
        obj = self.get(id)
        if obj is None:
            return False
        self.db.delete(obj)
        self.db.commit()
        return True
