"""
Servicio de Habitación. Reglas de negocio:
- el número es único;
- no se puede eliminar una habitación con tareas activas;
- disponibilidad automática: si tiene tareas activas -> no disponible;
- expone campos calculados (tickets activos/total, en trabajo).

Campos del nuevo esquema:
- esta_disponible: la habitación puede recibir huéspedes (no tiene trabajo pendiente).
- esta_uso: hay un huésped ocupándola (lo controla recepción, no las tareas).
"""
from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.controller.schemas_habitacion import HabitacionCreate, HabitacionRead, HabitacionUpdate
from app.core.exceptions import ConflictError
from app.infra.repository_habitacion import HabitacionRepository
from app.services.base_service import BaseService
from app.services.entities import Habitacion


class HabitacionService(BaseService[Habitacion, HabitacionCreate, HabitacionUpdate]):
    entity_name = "Habitación"

    def __init__(self, db: Session):
        self.db = db
        self.hab_repo = HabitacionRepository(db)
        super().__init__(self.hab_repo)

    # --- hooks de validación ---
    def before_create(self, payload: dict[str, Any]) -> None:
        numero = payload.get("numero")
        if numero is not None and self.hab_repo.existe_numero(numero):
            raise ConflictError(f"La habitación {numero} ya existe.")

    def before_update(self, id: int, payload: dict[str, Any]) -> None:
        if "numero" in payload and payload["numero"] is not None:
            if self.hab_repo.existe_numero(payload["numero"], excluir_id=id):
                raise ConflictError(f"La habitación {payload['numero']} ya existe.")

    def before_delete(self, id: int) -> None:
        activos = self.hab_repo.contar_tickets(id, solo_activos=True)
        if activos > 0:
            raise ConflictError(
                f"No se puede eliminar: la habitación tiene {activos} ticket(s) activo(s). "
                "Complétalos o reasígnalos primero."
            )

    # --- disponibilidad automática ---
    def recalcular_disponibilidad(self, id_habitacion: int) -> None:
        """
        Si la habitación tiene tareas activas (no completadas) -> no disponible.
        Si no tiene tareas activas -> disponible.
        No modifica 'esta_uso' (ocupación por huésped).
        """
        hab = self.hab_repo.get(id_habitacion)
        if hab is None:
            return
        activos = self.hab_repo.contar_tickets(id_habitacion, solo_activos=True)
        disponible = activos == 0
        if hab.esta_disponible != disponible:
            self.hab_repo.update(id_habitacion, {"esta_disponible": disponible})

    # --- lectura enriquecida ---
    def get_read(self, id: int) -> HabitacionRead:
        return self._to_read(self.get(id))

    def list_read(self, skip: int = 0, limit: int = 300) -> list[HabitacionRead]:
        return [self._to_read(h) for h in self.list(skip=skip, limit=limit)]

    def _to_read(self, h: Habitacion) -> HabitacionRead:
        activos = self.hab_repo.contar_tickets(h.id, solo_activos=True)
        total = self.hab_repo.contar_tickets(h.id, solo_activos=False)
        dto = HabitacionRead.model_validate(h)
        dto.tickets_activos = activos
        dto.tickets_total = total
        dto.en_trabajo = activos > 0
        return dto
