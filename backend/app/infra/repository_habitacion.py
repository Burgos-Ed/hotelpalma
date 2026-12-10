"""Repositorio de Habitación: consultas de tickets sobre el CRUD base."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.infra.base_repository import BaseRepository
from app.services.entities import Estado, Habitacion, Tarea


class HabitacionRepository(BaseRepository[Habitacion]):
    def __init__(self, db: Session):
        super().__init__(Habitacion, db)

    def existe_numero(self, numero: int, excluir_id: int | None = None) -> bool:
        stmt = select(Habitacion).where(Habitacion.numero == numero)
        if excluir_id is not None:
            stmt = stmt.where(Habitacion.id != excluir_id)
        return self.db.execute(stmt).first() is not None

    def contar_tickets(self, id_habitacion: int, solo_activos: bool) -> int:
        """Cuenta tareas de una habitación. Si solo_activos, excluye 'Completada'."""
        stmt = select(func.count(Tarea.id)).where(Tarea.id_habitacion == id_habitacion)
        if solo_activos:
            stmt = (
                stmt.join(Estado, Estado.id == Tarea.id_estado)
                .where(Estado.nombre != "Completada")
            )
        return self.db.execute(stmt).scalar_one()
