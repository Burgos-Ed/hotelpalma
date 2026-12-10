"""Repositorio de Tarea: asignaciones multipersona, comentarios y estados."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.infra.base_repository import BaseRepository
from app.services.entities import Estado, Tarea, TareaAsignacion, TareaComentario


class TareaRepository(BaseRepository[Tarea]):
    def __init__(self, db: Session):
        super().__init__(Tarea, db)

    # ---- estados (catálogo) ----
    def estado_id(self, nombre: str) -> int | None:
        """Devuelve el id del estado con ese nombre, o None."""
        stmt = select(Estado.id).where(Estado.nombre == nombre)
        return self.db.execute(stmt).scalar_one_or_none()

    def estado_nombre(self, id_estado: int) -> str | None:
        stmt = select(Estado.nombre).where(Estado.id == id_estado)
        return self.db.execute(stmt).scalar_one_or_none()

    # ---- asignaciones (tabla puente) ----
    def set_asignaciones(self, id_tarea: int, ids_persona: list[int]) -> None:
        """Reemplaza el conjunto de personas asignadas a la tarea."""
        actuales = self.db.execute(
            select(TareaAsignacion).where(TareaAsignacion.id_tarea == id_tarea)
        ).scalars().all()
        for a in actuales:
            self.db.delete(a)
        for pid in dict.fromkeys(ids_persona):
            self.db.add(TareaAsignacion(id_tarea=id_tarea, id_persona=pid))
        self.db.commit()

    # ---- comentarios / bitácora ----
    def add_comentario(self, com: TareaComentario) -> TareaComentario:
        self.db.add(com)
        self.db.commit()
        self.db.refresh(com)
        return com

    def get_comentario(self, id_comentario: int) -> TareaComentario | None:
        return self.db.get(TareaComentario, id_comentario)

    def update_comentario(self, id_comentario: int, texto: str) -> TareaComentario | None:
        com = self.db.get(TareaComentario, id_comentario)
        if com is None:
            return None
        com.comentario = texto
        self.db.commit()
        self.db.refresh(com)
        return com

    def list_comentarios(self, id_tarea: int) -> list[TareaComentario]:
        stmt = (
            select(TareaComentario)
            .where(TareaComentario.id_tarea == id_tarea)
            .order_by(TareaComentario.fecha.asc())
        )
        return list(self.db.execute(stmt).scalars().all())
