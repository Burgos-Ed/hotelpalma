"""
Servicios que SOLO heredan el CRUD base (sin lógica de negocio adicional).

Area, Cargo y Estado: el comportamiento de BaseService es suficiente.
Van todos en un archivo según el criterio del patrón.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.infra.repositories_basic import AreaRepository, CargoRepository, EstadoRepository
from app.services.base_service import BaseService
from app.services.entities import Area, Cargo, Estado


class AreaService(BaseService[Area, "AreaCreate", "AreaUpdate"]):  # type: ignore[name-defined]
    entity_name = "Área"

    def __init__(self, db: Session):
        super().__init__(AreaRepository(db))


class CargoService(BaseService[Cargo, "CargoCreate", "CargoUpdate"]):  # type: ignore[name-defined]
    entity_name = "Cargo"

    def __init__(self, db: Session):
        super().__init__(CargoRepository(db))


class EstadoService(BaseService[Estado, "EstadoCreate", "EstadoUpdate"]):  # type: ignore[name-defined]
    entity_name = "Estado"

    def __init__(self, db: Session):
        super().__init__(EstadoRepository(db))
