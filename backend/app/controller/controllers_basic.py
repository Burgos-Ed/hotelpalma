"""
Controladores que SOLO exponen el CRUD base.

Area, Cargo y Estado: se instancian con BaseController pasándoles sus esquemas y
una fábrica de servicio. No añaden rutas, así que van juntos en un archivo.

Cada uno expone su `.router` para que main.py lo incluya.
"""
from __future__ import annotations

from app.controller.base_controller import BaseController
from app.controller.schemas_basic import (
    AreaCreate,
    AreaRead,
    AreaUpdate,
    CargoCreate,
    CargoRead,
    CargoUpdate,
    EstadoCreate,
    EstadoRead,
    EstadoUpdate,
)
from app.services.services_basic import AreaService, CargoService, EstadoService

area_controller = BaseController(
    prefix="/areas",
    tag="Áreas",
    read_schema=AreaRead,
    create_schema=AreaCreate,
    update_schema=AreaUpdate,
    service_factory=lambda db: AreaService(db),
)

cargo_controller = BaseController(
    prefix="/cargos",
    tag="Cargos",
    read_schema=CargoRead,
    create_schema=CargoCreate,
    update_schema=CargoUpdate,
    service_factory=lambda db: CargoService(db),
)

estado_controller = BaseController(
    prefix="/estados",
    tag="Estados",
    read_schema=EstadoRead,
    create_schema=EstadoCreate,
    update_schema=EstadoUpdate,
    service_factory=lambda db: EstadoService(db),
)

# Routers que main.py incluirá.
area_router = area_controller.router
cargo_router = cargo_controller.router
estado_router = estado_controller.router
