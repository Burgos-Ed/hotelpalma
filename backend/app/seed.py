"""
Datos iniciales (seed) — esquema actualizado.

Crea: estados, áreas, cargos, permisos por cargo/área, un administrador, un
supervisor y AL MENOS 3 operarios por cada área, además de habitaciones de ejemplo.

Las contraseñas del seed son FIJAS y conocidas (para pruebas). Se listan en el
archivo CREDENCIALES_SEED.md que se entrega aparte.

Uso:  python -m app.seed
(Requiere que las tablas existan: ejecuta antes las migraciones de Alembic.)
"""
from __future__ import annotations

from datetime import date

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.services.entities import (
    Area, Cargo, CargoPermiso, Estado, Habitacion, Personal,
)

# ---- catálogos ----
ESTADOS = ["Pendiente", "En progreso", "Por validar", "Completada"]
AREAS = ["Limpieza", "Mantenimiento", "Lavandería", "Recepción"]
CARGOS = ["Administrador", "Supervisor", "Operativo"]

# ---- personal por área (documento, nombre, apellidos, nivel, contraseña) ----
# 3 operarios por área. Documento = CC ficticia.
OPERARIOS = {
    "Limpieza": [
        ("1001", "Camila", "Rojas", 4, "Limpieza1*"),
        ("1002", "Andrés", "Peña", 3, "Limpieza2*"),
        ("1003", "Valentina", "Suárez", 5, "Limpieza3*"),
    ],
    "Mantenimiento": [
        ("2001", "Jorge", "Ramírez", 5, "Manten1*"),
        ("2002", "Diego", "Castaño", 3, "Manten2*"),
        ("2003", "Felipe", "Moreno", 4, "Manten3*"),
    ],
    "Lavandería": [
        ("3001", "Laura", "Gómez", 3, "Lavan1*"),
        ("3002", "Sofía", "Díaz", 4, "Lavan2*"),
        ("3003", "Mariana", "Ortiz", 2, "Lavan3*"),
    ],
    "Recepción": [
        ("4001", "Daniel", "Herrera", 4, "Recep1*"),
        ("4002", "Paula", "Vargas", 5, "Recep2*"),
        ("4003", "Sebastián", "Niño", 3, "Recep3*"),
    ],
}

ADMIN = ("9000", "Mariana", "Castro", "gerente@hotelpalma.co", "Admin123*")
SUPERVISOR = ("9001", "Ricardo", "León", "supervisor@hotelpalma.co", "Super123*", "Mantenimiento")


def run() -> None:
    db = SessionLocal()
    try:
        # --- Estados ---
        if not db.query(Estado).first():
            db.add_all([Estado(nombre=n) for n in ESTADOS])
        # --- Áreas ---
        if not db.query(Area).first():
            db.add_all([Area(nombre=n) for n in AREAS])
        # --- Cargos ---
        if not db.query(Cargo).first():
            db.add_all([Cargo(nombre=n) for n in CARGOS])
        db.commit()

        areas = {a.nombre: a for a in db.query(Area).all()}
        cargos = {c.nombre: c for c in db.query(Cargo).all()}

        # --- Permisos por cargo y área ---
        if not db.query(CargoPermiso).first():
            for area in areas.values():
                # Administrador y Supervisor: lectura + escritura en todas las áreas
                db.add(CargoPermiso(id_cargo=cargos["Administrador"].id, id_area=area.id, lectura=True, escritura=True))
                db.add(CargoPermiso(id_cargo=cargos["Supervisor"].id, id_area=area.id, lectura=True, escritura=True))
                # Operativo: solo lectura
                db.add(CargoPermiso(id_cargo=cargos["Operativo"].id, id_area=area.id, lectura=True, escritura=False))
            db.commit()

        # --- Administrador ---
        if not db.query(Personal).filter_by(correo=ADMIN[3]).first():
            db.add(Personal(
                documento=ADMIN[0], nombre=ADMIN[1], apellidos=ADMIN[2],
                correo=ADMIN[3], contrasena=hash_password(ADMIN[4]),
                nivel_competencia=5, fecha_valoracion=date.today(),
                rol="admin", id_cargo=cargos["Administrador"].id,
                id_area=areas["Limpieza"].id,
            ))

        # --- Supervisor ---
        if not db.query(Personal).filter_by(correo=SUPERVISOR[3]).first():
            db.add(Personal(
                documento=SUPERVISOR[0], nombre=SUPERVISOR[1], apellidos=SUPERVISOR[2],
                correo=SUPERVISOR[3], contrasena=hash_password(SUPERVISOR[4]),
                nivel_competencia=5, fecha_valoracion=date.today(),
                rol="supervisor", id_cargo=cargos["Supervisor"].id,
                id_area=areas[SUPERVISOR[5]].id,
            ))
        db.commit()

        # --- Operarios (3 por área) ---
        for area_nombre, lista in OPERARIOS.items():
            for doc, nom, ape, nivel, pwd in lista:
                correo = _correo(nom, ape)
                if db.query(Personal).filter_by(documento=doc).first():
                    continue
                db.add(Personal(
                    documento=doc, nombre=nom, apellidos=ape,
                    correo=correo, contrasena=hash_password(pwd),
                    nivel_competencia=nivel, fecha_valoracion=date.today(),
                    rol="operativo", id_cargo=cargos["Operativo"].id,
                    id_area=areas[area_nombre].id,
                ))
        db.commit()

        # --- Habitaciones de ejemplo ---
        if not db.query(Habitacion).first():
            ejemplos = [
                (101, "Sencilla", True, False), (102, "Sencilla", True, True),
                (103, "Doble", True, False), (201, "Doble", True, True),
                (202, "Familiar", True, False), (301, "Suite", True, False),
                (401, "Suite Presidencial", True, False),
            ]
            for num, cat, disp, uso in ejemplos:
                db.add(Habitacion(numero=num, categoria=cat, esta_disponible=disp, esta_uso=uso))
        db.commit()

        print("Seed completado. Admin: gerente@hotelpalma.co / Admin123*")
    finally:
        db.close()


def _correo(nombre: str, apellidos: str) -> str:
    import unicodedata
    def slug(t):
        t = unicodedata.normalize("NFD", t or "").encode("ascii", "ignore").decode()
        return "".join(c for c in t.lower() if c.isalpha())
    return f"{slug(nombre)}.{slug(apellidos)}@hotelpalma.co"


if __name__ == "__main__":
    run()
