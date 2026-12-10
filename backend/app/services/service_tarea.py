"""
Servicio de Tarea. Lógica de negocio:
- estados por catálogo (FK a ESTADOS);
- asignación multipersona + sugerencia automática (AsignacionService);
- registro de tiempos (inicio, finalización) y cálculo en horas/minutos;
- rechazo de tarea: vuelve a 'Pendiente' y sube la prioridad a 'Alta';
- al cambiar el estado, se actualiza automáticamente el estado de la habitación.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.controller.schemas_tarea import (
    ComentarioCreate,
    TareaCreate,
    TareaRead,
    TareaUpdate,
)
from app.core.exceptions import DomainError, NotFoundError
from app.core.timeutils import formato_hm, minutos_entre
from app.infra.repository_personal import PersonalRepository
from app.infra.repository_tarea import TareaRepository
from app.services.base_service import BaseService
from app.services.entities import Estado, Tarea, TareaComentario
from app.services.service_asignacion import AsignacionService
from app.services.service_habitacion import HabitacionService

# Flujo de estados (por nombre). Deben existir en la tabla ESTADOS (ver seed).
ESTADOS_FLUJO = ["Pendiente", "En progreso", "Por validar", "Completada"]


class TareaService(BaseService[Tarea, TareaCreate, TareaUpdate]):
    entity_name = "Tarea"

    def __init__(self, db: Session):
        self.db = db
        self.tarea_repo = TareaRepository(db)
        self.per_repo = PersonalRepository(db)
        super().__init__(self.tarea_repo)

    # ---------- helpers de estado ----------
    def _estado_id(self, nombre: str) -> int:
        eid = self.tarea_repo.estado_id(nombre)
        if eid is None:
            raise DomainError(f"El estado '{nombre}' no existe en el catálogo. Ejecuta el seed.")
        return eid

    def _estado_nombre(self, id_estado: int) -> str:
        return self.tarea_repo.estado_nombre(id_estado) or "Desconocido"

    # ---------- crear ----------
    def create(self, data: TareaCreate) -> Tarea:  # type: ignore[override]
        payload = data.model_dump()
        personas = payload.pop("personas", []) or []
        estado_inicial = payload.pop("estado", None) or "Pendiente"
        payload["id_estado"] = self._estado_id(estado_inicial)

        obj = self.repo.create(payload)

        if personas:
            self.tarea_repo.set_asignaciones(obj.id, personas)
            # al asignar de una vez, la tarea pasa a "En progreso" y marca inicio
            self._set_estado(obj, "En progreso")
            self.db.refresh(obj)

        self._sincronizar_habitacion(obj.id_habitacion)
        return obj

    # ---------- actualizar ----------
    def update(self, id: int, data: TareaUpdate) -> Tarea:  # type: ignore[override]
        self.get(id)
        payload = data.model_dump(exclude_unset=True)
        personas = payload.pop("personas", None)
        estado_nombre = payload.pop("estado", None)

        obj = self.repo.update(id, payload) if payload else self.get(id)

        if personas is not None:
            self.tarea_repo.set_asignaciones(id, personas)
            self.db.refresh(obj)
            # si ahora tiene gente y estaba pendiente, arranca
            if personas and self._estado_nombre(obj.id_estado) == "Pendiente":
                self._set_estado(obj, "En progreso")

        if estado_nombre is not None:
            self.cambiar_estado(id, estado_nombre)
            obj = self.get(id)

        self._sincronizar_habitacion(obj.id_habitacion)
        return obj

    # ---------- cambiar estado ----------
    def cambiar_estado(self, id: int, estado_nombre: str) -> Tarea:
        if estado_nombre not in ESTADOS_FLUJO:
            raise DomainError(f"Estado inválido: {estado_nombre}.")
        tarea = self.get(id)
        self._set_estado(tarea, estado_nombre)
        self._sincronizar_habitacion(tarea.id_habitacion)
        return self.get(id)

    def _set_estado(self, tarea: Tarea, nombre: str) -> None:
        """Aplica el estado y gestiona las marcas de tiempo asociadas."""
        ahora = datetime.now(timezone.utc)
        cambios: dict[str, Any] = {"id_estado": self._estado_id(nombre)}

        if nombre == "En progreso" and tarea.fecha_inicio is None:
            cambios["fecha_inicio"] = ahora
        if nombre == "Completada" and tarea.fecha_finalizacion is None:
            cambios["fecha_finalizacion"] = ahora

        self.repo.update(tarea.id, cambios)

    # ---------- rechazo (validación negativa) ----------
    def rechazar(self, id: int, observaciones: str = "") -> Tarea:
        """
        El supervisor/admin rechaza una tarea:
        vuelve a 'Pendiente' y su prioridad sube a 'Alta'.
        """
        tarea = self.get(id)
        self.repo.update(id, {
            "prioridad": "Alta",
            "fecha_finalizacion": None,   # ya no está terminada
        })
        self._set_estado(self.get(id), "Pendiente")
        if observaciones:
            self.add_comentario_texto(id, f"Tarea rechazada: {observaciones}", None, "supervisor")
        self._sincronizar_habitacion(tarea.id_habitacion)
        return self.get(id)

    def aprobar(self, id: int) -> Tarea:
        """El supervisor/admin aprueba: la tarea queda Completada."""
        return self.cambiar_estado(id, "Completada")

    # ---------- sugerencia de asignación ----------
    def sugerir_asignacion(
        self, id_area: int | None, prioridad: str, cantidad: int,
        nivel_min: int = 1, nivel_max: int = 5,
    ) -> list[dict]:
        motor = AsignacionService(self.db)
        candidatos = motor.sugerir(id_area, prioridad, cantidad, nivel_min, nivel_max)
        return [
            {
                "id": c.id,
                "nombre": c.nombre,
                "apellidos": c.apellidos,
                "nivel_competencia": c.nivel_competencia,
                "carga_actual": c.carga_actual,
                "puntaje": c.puntaje,
                "sugerido": i < cantidad,   # los primeros `cantidad` van preseleccionados
            }
            for i, c in enumerate(candidatos)
        ]

    # ---------- habitación automática ----------
    def _sincronizar_habitacion(self, id_habitacion: int) -> None:
        """
        Actualiza esta_disponible de la habitación según tenga o no tareas activas.
        Regla: si tiene tareas activas (no completadas) -> no disponible.
                si no tiene tareas activas -> disponible.
        Ojo: 'esta_uso' (huésped) NO se toca aquí; puede haber huésped y además
        tareas. La disponibilidad refleja si hay trabajo pendiente.
        """
        HabitacionService(self.db).recalcular_disponibilidad(id_habitacion)

    # ---------- lectura enriquecida ----------
    def to_read(self, t: Tarea) -> TareaRead:
        dto = TareaRead.model_validate(t)
        dto.estado = self._estado_nombre(t.id_estado)
        dto.personas = [
            {"id": a.persona.id, "nombre": a.persona.nombre, "apellidos": a.persona.apellidos}
            for a in t.asignaciones
        ]
        # tiempos calculados
        mins_ejec = minutos_entre(t.fecha_inicio, t.fecha_finalizacion)
        dto.minutos_ejecucion = mins_ejec
        dto.tiempo_ejecucion_str = formato_hm(mins_ejec)
        mins_desde_creacion = minutos_entre(t.fecha_creacion, t.fecha_inicio)
        dto.minutos_hasta_inicio = mins_desde_creacion
        dto.tiempo_hasta_inicio_str = formato_hm(mins_desde_creacion)
        return dto

    def get_read(self, id: int) -> TareaRead:
        return self.to_read(self.get(id))

    def list_read(self, skip: int = 0, limit: int = 500) -> list[TareaRead]:
        return [self.to_read(t) for t in self.list(skip=skip, limit=limit)]

    # ---------- comentarios ----------
    def add_comentario(self, id_tarea: int, data: ComentarioCreate) -> TareaComentario:
        self.get(id_tarea)
        persona = self.per_repo.get(data.id_persona) if data.id_persona else None
        autor = f"{persona.nombre} {persona.apellidos}".strip() if persona else "Sistema"
        rol = persona.rol if persona else ""
        return self.add_comentario_texto(id_tarea, data.comentario, data.id_persona, rol, autor)

    def add_comentario_texto(self, id_tarea, texto, id_persona, rol="", autor="Sistema"):
        com = TareaComentario(
            id_tarea=id_tarea, id_persona=id_persona,
            autor=autor, rol=rol, comentario=texto,
        )
        return self.tarea_repo.add_comentario(com)

    def list_comentarios(self, id_tarea: int) -> list[TareaComentario]:
        self.get(id_tarea)
        return self.tarea_repo.list_comentarios(id_tarea)

    def editar_comentario(self, id_tarea: int, id_comentario: int, texto: str, id_persona: int | None) -> TareaComentario:
        """Edita un comentario. Solo el autor puede editar el suyo."""
        self.get(id_tarea)
        com = self.tarea_repo.get_comentario(id_comentario)
        if com is None or com.id_tarea != id_tarea:
            raise NotFoundError("Comentario no encontrado.")
        # solo el autor puede editar (si el comentario tiene autor identificado)
        if com.id_persona is not None and com.id_persona != id_persona:
            raise DomainError("Solo puedes editar tus propios comentarios.")
        return self.tarea_repo.update_comentario(id_comentario, texto)
