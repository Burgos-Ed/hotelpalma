"""Controlador de Personal/Operarios. CRUD; al crear devuelve credenciales generadas."""
from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controller.schemas_personal import (
    PersonalCreate,
    PersonalCreatedRead,
    PersonalRead,
    PersonalUpdate,
)
from app.core.database import get_db
from app.services.service_personal import PersonalService

router = APIRouter(prefix="/personal", tags=["Personal"])


@router.get("", response_model=list[PersonalRead])
def listar(skip: int = 0, limit: int = 200, db: Session = Depends(get_db)):
    return PersonalService(db).list(skip=skip, limit=limit)


@router.get("/{item_id}", response_model=PersonalRead)
def obtener(item_id: int, db: Session = Depends(get_db)):
    return PersonalService(db).get(item_id)


@router.post("", response_model=PersonalCreatedRead, status_code=status.HTTP_201_CREATED)
def crear(payload: PersonalCreate, db: Session = Depends(get_db)):
    # genera correo + contraseña automáticamente
    return PersonalService(db).create_con_credenciales(payload)


@router.put("/{item_id}", response_model=PersonalRead)
def actualizar(item_id: int, payload: PersonalUpdate, db: Session = Depends(get_db)):
    return PersonalService(db).update(item_id, payload)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar(item_id: int, db: Session = Depends(get_db)):
    PersonalService(db).delete(item_id)
    return None
