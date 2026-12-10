"""
Entidades ORM (capa SERVICES) — alineadas con el diagrama E-R actualizado.

Tablas: CARGOS, CARGOS_PERMISOS, AREAS, PERSONAL, HABITACION, ESTADOS,
TAREA, TAREA_ASIGNACION, VALIDACION, TAREA_COMENTARIO.

Cambios respecto a la versión anterior:
- PERSONAL agrega `documento` (CC / número de identificación).
- CARGOS_PERMISOS es una tabla propia (permisos por cargo y área).
- HABITACION usa `esta_disponible` y `esta_uso` (booleanos) en vez de estado/ocupado.
- TAREA referencia ESTADOS por FK (`id_estado`) y agrega titulo, fecha_inicio,
  fecha_finalizacion y tiempo_esperado. Todos los tiempos son DATETIME.
- La bitácora ahora es TAREA_COMENTARIO.
"""
from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Cargo(Base):
    __tablename__ = "cargos"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)

    permisos: Mapped[list["CargoPermiso"]] = relationship(
        back_populates="cargo", cascade="all, delete-orphan", lazy="selectin"
    )


class Area(Base):
    __tablename__ = "areas"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)


class CargoPermiso(Base):
    """Permisos de un cargo sobre un área (CARGOS_PERMISOS)."""
    __tablename__ = "cargos_permisos"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_cargo: Mapped[int] = mapped_column(ForeignKey("cargos.id"), nullable=False)
    id_area: Mapped[int] = mapped_column(ForeignKey("areas.id"), nullable=False)
    lectura: Mapped[bool] = mapped_column(Boolean, default=True)
    escritura: Mapped[bool] = mapped_column(Boolean, default=False)

    cargo: Mapped["Cargo"] = relationship(back_populates="permisos")
    area: Mapped["Area"] = relationship(lazy="joined")


class Personal(Base):
    __tablename__ = "personal"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    documento: Mapped[str] = mapped_column(String(30), nullable=False, unique=True)  # CC
    nombre: Mapped[str] = mapped_column(String(80), nullable=False)
    apellidos: Mapped[str] = mapped_column(String(120), default="")
    correo: Mapped[str] = mapped_column(String(160), nullable=False, unique=True)
    contrasena: Mapped[str] = mapped_column(String(255), nullable=False)  # hash
    nivel_competencia: Mapped[int] = mapped_column(SmallInteger, default=1)
    fecha_valoracion: Mapped[date | None] = mapped_column(Date, nullable=True)
    # rol de acceso: 'admin' | 'supervisor' | 'operativo'
    rol: Mapped[str] = mapped_column(String(20), default="operativo")

    id_cargo: Mapped[int | None] = mapped_column(ForeignKey("cargos.id"), nullable=True)
    id_area: Mapped[int | None] = mapped_column(ForeignKey("areas.id"), nullable=True)

    cargo: Mapped["Cargo"] = relationship(lazy="joined")
    area: Mapped["Area"] = relationship(lazy="joined")


class Habitacion(Base):
    __tablename__ = "habitacion"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    numero: Mapped[int] = mapped_column(Integer, nullable=False, unique=True)
    categoria: Mapped[str] = mapped_column(String(40), default="Sencilla")
    # esta_disponible: la habitación puede recibir huéspedes / no está bloqueada
    esta_disponible: Mapped[bool] = mapped_column(Boolean, default=True)
    # esta_uso: hay un huésped ocupándola actualmente
    esta_uso: Mapped[bool] = mapped_column(Boolean, default=False)


class Estado(Base):
    """Catálogo de estados de una tarea (Pendiente, En proceso, Por validar, Completada...)."""
    __tablename__ = "estados"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)


class Tarea(Base):
    __tablename__ = "tarea"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titulo: Mapped[str] = mapped_column(String(120), nullable=False)
    prioridad: Mapped[str] = mapped_column(String(20), default="Media")  # Alta|Media|Baja
    descripcion: Mapped[str] = mapped_column(Text, default="")

    id_estado: Mapped[int] = mapped_column(ForeignKey("estados.id"), nullable=False)
    id_habitacion: Mapped[int] = mapped_column(ForeignKey("habitacion.id"), nullable=False)
    id_area: Mapped[int | None] = mapped_column(ForeignKey("areas.id"), nullable=True)

    # Todos los tiempos son DATETIME (fecha + hora + minuto)
    fecha_creacion: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    fecha_inicio: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fecha_finalizacion: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fecha_limite: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # tiempo estimado que debería tomar la tarea (en minutos)
    tiempo_esperado: Mapped[int | None] = mapped_column(Integer, nullable=True)

    estado_rel: Mapped["Estado"] = relationship(lazy="joined")
    habitacion: Mapped["Habitacion"] = relationship(lazy="joined")
    area: Mapped["Area"] = relationship(lazy="joined")

    asignaciones: Mapped[list["TareaAsignacion"]] = relationship(
        back_populates="tarea", cascade="all, delete-orphan", lazy="selectin"
    )
    comentarios: Mapped[list["TareaComentario"]] = relationship(
        back_populates="tarea", cascade="all, delete-orphan", lazy="selectin"
    )


class TareaAsignacion(Base):
    """Tabla puente TAREA <-> PERSONAL (varias personas por tarea)."""
    __tablename__ = "tarea_asignacion"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_tarea: Mapped[int] = mapped_column(ForeignKey("tarea.id"), nullable=False)
    id_persona: Mapped[int] = mapped_column(ForeignKey("personal.id"), nullable=False)

    tarea: Mapped["Tarea"] = relationship(back_populates="asignaciones")
    persona: Mapped["Personal"] = relationship(lazy="joined")


class Validacion(Base):
    """Registro de validación de una tarea por un supervisor (VALIDACION)."""
    __tablename__ = "validacion"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_persona: Mapped[int] = mapped_column(ForeignKey("personal.id"), nullable=False)
    id_tarea: Mapped[int] = mapped_column(ForeignKey("tarea.id"), nullable=False)
    es_aceptado: Mapped[bool] = mapped_column(Boolean, default=False)
    fecha_validacion: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    observaciones: Mapped[str] = mapped_column(Text, default="")


class TareaComentario(Base):
    """Bitácora / comentarios de una tarea (TAREA_COMENTARIO)."""
    __tablename__ = "tarea_comentario"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    id_tarea: Mapped[int] = mapped_column(ForeignKey("tarea.id"), nullable=False)
    id_persona: Mapped[int | None] = mapped_column(ForeignKey("personal.id"), nullable=True)
    autor: Mapped[str] = mapped_column(String(160), default="")
    rol: Mapped[str] = mapped_column(String(20), default="")
    comentario: Mapped[str] = mapped_column(Text, nullable=False)
    fecha: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tarea: Mapped["Tarea"] = relationship(back_populates="comentarios")
