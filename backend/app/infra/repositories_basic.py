"""
Repositorios que SOLO heredan el CRUD base (sin lógica adicional).

No definen métodos nuevos: BaseRepository ya les da get/list/create/update/delete.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.infra.base_repository import BaseRepository
from app.services.entities import Area, Cargo, Estado


class AreaRepository(BaseRepository[Area]):
    def __init__(self, db: Session):
        super().__init__(Area, db)


class CargoRepository(BaseRepository[Cargo]):
    def __init__(self, db: Session):
        super().__init__(Cargo, db)


class EstadoRepository(BaseRepository[Estado]):
    def __init__(self, db: Session):
        super().__init__(Estado, db)
