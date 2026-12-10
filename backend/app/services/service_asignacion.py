"""
Motor de asignación automática de tareas (capa SERVICES).

Sugiere qué persona(s) asignar a una tarea combinando:
  1. Área: solo personal cuya área coincide con el área de la tarea.
  2. Habilidad: mayor nivel_competencia primero.
  3. Carga de trabajo: menos tareas activas primero.
  4. Prioridad: en tareas de prioridad Alta se favorece más el nivel de competencia.

Devuelve una lista ORDENADA de candidatos (los mejores primero). El controlador
toma los primeros N según cuántas personas pidió el usuario, pero como el usuario
confirma/ajusta, se devuelve la lista completa con su puntaje para mostrarla.
"""
from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.services.entities import Personal, Tarea, TareaAsignacion


@dataclass
class Candidato:
    id: int
    nombre: str
    apellidos: str
    nivel_competencia: int
    carga_actual: int          # nº de tareas activas asignadas
    puntaje: float             # mayor = mejor candidato


# estados que NO cuentan como carga (tarea ya terminada)
ESTADOS_CERRADOS = {"Completada"}


class AsignacionService:
    def __init__(self, db: Session):
        self.db = db

    def _carga_de(self, id_persona: int) -> int:
        """Cuenta las tareas activas (no completadas) asignadas a una persona."""
        from app.services.entities import Estado

        stmt = (
            select(func.count(TareaAsignacion.id))
            .join(Tarea, Tarea.id == TareaAsignacion.id_tarea)
            .join(Estado, Estado.id == Tarea.id_estado)
            .where(TareaAsignacion.id_persona == id_persona)
            .where(Estado.nombre.notin_(ESTADOS_CERRADOS))
        )
        return self.db.execute(stmt).scalar_one()

    def sugerir(
        self,
        id_area: int | None,
        prioridad: str,
        cantidad: int,
        nivel_min: int = 1,
        nivel_max: int = 5,
    ) -> list[Candidato]:
        """
        Devuelve la lista de candidatos ordenada del mejor al peor.
        `cantidad` no recorta la lista: solo se usa como referencia; el front
        preselecciona los primeros `cantidad`. Filtra por área y rango de nivel.
        """
        # tolera rango invertido
        if nivel_min > nivel_max:
            nivel_min, nivel_max = nivel_max, nivel_min

        # 1) personal del área y dentro del rango de nivel
        stmt = select(Personal).where(Personal.rol == "operativo")
        if id_area is not None:
            stmt = stmt.where(Personal.id_area == id_area)
        stmt = stmt.where(Personal.nivel_competencia >= nivel_min)
        stmt = stmt.where(Personal.nivel_competencia <= nivel_max)
        personas = list(self.db.execute(stmt).scalars().all())

        # 2) puntaje de cada persona
        #    - nivel de competencia (0..5) pesa más si la prioridad es Alta
        #    - la carga resta (queremos repartir el trabajo)
        peso_nivel = 2.0 if prioridad == "Alta" else 1.3
        peso_carga = 1.0

        candidatos: list[Candidato] = []
        for p in personas:
            carga = self._carga_de(p.id)
            puntaje = (p.nivel_competencia * peso_nivel) - (carga * peso_carga)
            candidatos.append(
                Candidato(
                    id=p.id,
                    nombre=p.nombre,
                    apellidos=p.apellidos or "",
                    nivel_competencia=p.nivel_competencia,
                    carga_actual=carga,
                    puntaje=round(puntaje, 2),
                )
            )

        # 3) ordenar: mayor puntaje primero; a igualdad, menor carga, luego mayor nivel
        candidatos.sort(key=lambda c: (-c.puntaje, c.carga_actual, -c.nivel_competencia))
        return candidatos
