"""
Configuración de SQLAlchemy: engine, sesión y Base declarativa.
Esta es la base de la capa de infraestructura.
"""
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session

from app.core.config import settings

# Engine único de la aplicación.
# pool_pre_ping evita conexiones muertas (útil con Supabase / conexiones remotas).
engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class Base(DeclarativeBase):
    """Base declarativa de la que heredan TODAS las entidades ORM."""
    pass


def get_db() -> Generator[Session, None, None]:
    """
    Dependencia de FastAPI: entrega una sesión y la cierra al terminar.
    Se inyecta en los controladores.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
