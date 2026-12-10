"""Controlador de Habitación. CRUD con lectura enriquecida (campos calculados)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controller.schemas_habitacion import (
    HabitacionCreate,
    HabitacionRead,
    HabitacionUpdate,
)
from app.core.database import get_db
from app.services.service_habitacion import HabitacionService

router = APIRouter(prefix="/habitaciones", tags=["Habitaciones"])


@router.get("", response_model=list[HabitacionRead])
def listar(skip: int = 0, limit: int = 200, db: Session = Depends(get_db)):
    return HabitacionService(db).list_read(skip=skip, limit=limit)


@router.get("/{item_id}", response_model=HabitacionRead)
def obtener(item_id: int, db: Session = Depends(get_db)):
    return HabitacionService(db).get_read(item_id)


@router.post("", response_model=HabitacionRead, status_code=status.HTTP_201_CREATED)
def crear(payload: HabitacionCreate, db: Session = Depends(get_db)):
    svc = HabitacionService(db)
    obj = svc.create(payload)
    return svc.get_read(obj.id)


@router.put("/{item_id}", response_model=HabitacionRead)
def actualizar(item_id: int, payload: HabitacionUpdate, db: Session = Depends(get_db)):
    svc = HabitacionService(db)
    svc.update(item_id, payload)
    return svc.get_read(item_id)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(item_id: int, db: Session = Depends(get_db)):
    HabitacionService(db).delete(item_id)
    return None
