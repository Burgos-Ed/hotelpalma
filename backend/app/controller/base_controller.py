"""
Clase base genérica de controlador (capa CONTROLLER).

Construye un APIRouter con los 5 endpoints CRUD (list, get, create, update, delete)
para cualquier entidad. Los controladores concretos heredan de esta clase; si una
entidad solo necesita CRUD, se registra con BaseController sin añadir nada.

Las rutas devuelven esquemas Pydantic de respuesta (capa controller = Endpoints + DTOs).
"""
from __future__ import annotations

from typing import Callable, Generic, Type, TypeVar

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services.base_service import BaseService

TEntity = TypeVar("TEntity")
TCreate = TypeVar("TCreate", bound=BaseModel)
TUpdate = TypeVar("TUpdate", bound=BaseModel)
TRead = TypeVar("TRead", bound=BaseModel)


class BaseController(Generic[TEntity, TCreate, TUpdate, TRead]):
    """
    Genera rutas CRUD para una entidad.

    Parámetros:
      - prefix:     ruta base, p. ej. "/habitaciones"
      - tag:        etiqueta para la documentación OpenAPI
      - read_schema: esquema Pydantic de salida
      - create_schema / update_schema: esquemas de entrada
      - service_factory: función (Session) -> BaseService que arma el servicio.
    """

    def __init__(
        self,
        *,
        prefix: str,
        tag: str,
        read_schema: Type[TRead],
        create_schema: Type[TCreate],
        update_schema: Type[TUpdate],
        service_factory: Callable[[Session], BaseService],
    ):
        self.prefix = prefix
        self.tag = tag
        self.read_schema = read_schema
        self.create_schema = create_schema
        self.update_schema = update_schema
        self.service_factory = service_factory
        self.router = APIRouter(prefix=prefix, tags=[tag])
        self._register_routes()

    def _register_routes(self) -> None:
        read_schema = self.read_schema
        create_schema = self.create_schema
        update_schema = self.update_schema
        service_factory = self.service_factory

        @self.router.get("", response_model=list[read_schema])
        def list_items(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
            return service_factory(db).list(skip=skip, limit=limit)

        @self.router.get("/{item_id}", response_model=read_schema)
        def get_item(item_id: int, db: Session = Depends(get_db)):
            return service_factory(db).get(item_id)

        @self.router.post("", response_model=read_schema, status_code=status.HTTP_201_CREATED)
        def create_item(payload: create_schema, db: Session = Depends(get_db)):  # type: ignore[valid-type]
            return service_factory(db).create(payload)

        @self.router.put("/{item_id}", response_model=read_schema)
        def update_item(item_id: int, payload: update_schema, db: Session = Depends(get_db)):  # type: ignore[valid-type]
            return service_factory(db).update(item_id, payload)

        @self.router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
        def delete_item(item_id: int, db: Session = Depends(get_db)):
            service_factory(db).delete(item_id)
            return None

    # Permite a las subclases añadir rutas extra antes de exponer el router.
    def extend(self) -> None:
        """Las subclases sobreescriben esto para registrar endpoints adicionales."""
