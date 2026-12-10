"""Repositorio de Personal: búsqueda por correo y por documento (CC)."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.infra.base_repository import BaseRepository
from app.services.entities import Personal


class PersonalRepository(BaseRepository[Personal]):
    def __init__(self, db: Session):
        super().__init__(Personal, db)

    def por_correo(self, correo: str) -> Personal | None:
        stmt = select(Personal).where(Personal.correo == correo)
        return self.db.execute(stmt).scalars().first()

    def correo_existe(self, correo: str) -> bool:
        return self.por_correo(correo) is not None

    def por_documento(self, documento: str) -> Personal | None:
        stmt = select(Personal).where(Personal.documento == documento)
        return self.db.execute(stmt).scalars().first()

    def documento_existe(self, documento: str) -> bool:
        return self.por_documento(documento) is not None
