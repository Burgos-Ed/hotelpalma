"""Controlador de Tarea. CRUD + estado + sugerencia + aprobar/rechazar + comentarios."""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controller.schemas_tarea import (
    CambiarEstadoRequest,
    CandidatoRead,
    ComentarioCreate,
    ComentarioRead,
    ComentarioUpdate,
    RechazarRequest,
    SugerenciaRequest,
    TareaCreate,
    TareaRead,
    TareaUpdate,
)
from app.core.database import get_db
from app.services.service_tarea import TareaService

router = APIRouter(prefix="/tareas", tags=["Tareas"])


@router.get("", response_model=list[TareaRead])
def listar(skip: int = 0, limit: int = 500, db: Session = Depends(get_db)):
    return TareaService(db).list_read(skip=skip, limit=limit)


@router.get("/{item_id}", response_model=TareaRead)
def obtener(item_id: int, db: Session = Depends(get_db)):
    return TareaService(db).get_read(item_id)


@router.post("", response_model=TareaRead, status_code=status.HTTP_201_CREATED)
def crear(payload: TareaCreate, db: Session = Depends(get_db)):
    svc = TareaService(db)
    obj = svc.create(payload)
    return svc.get_read(obj.id)


@router.put("/{item_id}", response_model=TareaRead)
def actualizar(item_id: int, payload: TareaUpdate, db: Session = Depends(get_db)):
    svc = TareaService(db)
    svc.update(item_id, payload)
    return svc.get_read(item_id)


@router.patch("/{item_id}/estado", response_model=TareaRead)
def cambiar_estado(item_id: int, payload: CambiarEstadoRequest, db: Session = Depends(get_db)):
    svc = TareaService(db)
    svc.cambiar_estado(item_id, payload.estado)
    return svc.get_read(item_id)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(item_id: int, db: Session = Depends(get_db)):
    TareaService(db).delete(item_id)
    return None


# ---- Sugerencia de asignación automática ----
@router.post("/sugerencia", response_model=list[CandidatoRead])
def sugerir(payload: SugerenciaRequest, db: Session = Depends(get_db)):
    return TareaService(db).sugerir_asignacion(
        payload.id_area, payload.prioridad, payload.cantidad,
        payload.nivel_min, payload.nivel_max,
    )


# ---- Aprobar / Rechazar (validación por supervisor) ----
@router.post("/{item_id}/aprobar", response_model=TareaRead)
def aprobar(item_id: int, db: Session = Depends(get_db)):
    svc = TareaService(db)
    svc.aprobar(item_id)
    return svc.get_read(item_id)


@router.post("/{item_id}/rechazar", response_model=TareaRead)
def rechazar(item_id: int, payload: RechazarRequest, db: Session = Depends(get_db)):
    svc = TareaService(db)
    svc.rechazar(item_id, payload.observaciones)
    return svc.get_read(item_id)


# ---- Comentarios / bitácora ----
@router.get("/{item_id}/comentarios", response_model=list[ComentarioRead])
def listar_comentarios(item_id: int, db: Session = Depends(get_db)):
    return TareaService(db).list_comentarios(item_id)


@router.post("/{item_id}/comentarios", response_model=ComentarioRead, status_code=status.HTTP_201_CREATED)
def crear_comentario(item_id: int, payload: ComentarioCreate, db: Session = Depends(get_db)):
    return TareaService(db).add_comentario(item_id, payload)


@router.put("/{item_id}/comentarios/{com_id}", response_model=ComentarioRead)
def editar_comentario(item_id: int, com_id: int, payload: ComentarioUpdate, db: Session = Depends(get_db)):
    return TareaService(db).editar_comentario(item_id, com_id, payload.comentario, payload.id_persona)
