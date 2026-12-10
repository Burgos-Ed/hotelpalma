"""Controlador de autenticación: login que emite JWT."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controller.schemas_personal import LoginRequest, LoginResponse
from app.core.database import get_db
from app.services.service_personal import PersonalService

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return PersonalService(db).login(payload.correo, payload.contrasena)
