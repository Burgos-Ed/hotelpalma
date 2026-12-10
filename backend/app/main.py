"""
Punto de entrada de la API (FastAPI).

Monta todos los routers de la capa controller, configura CORS y traduce las
excepciones de dominio a respuestas HTTP.
"""
from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.controller import (
    controller_auth,
    controller_habitacion,
    controller_personal,
    controller_tarea,
)
from app.controller.controllers_basic import area_router, cargo_router, estado_router
from app.core.config import settings
from app.core.exceptions import DomainError

app = FastAPI(title=settings.APP_NAME, version="1.0.0")

# --- CORS ---
origins = ["*"] if settings.CORS_ORIGINS.strip() == "*" else [
    o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Traducción de excepciones de dominio a HTTP ---
@app.exception_handler(DomainError)
async def domain_error_handler(_: Request, exc: DomainError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


# --- Rutas ---
prefix = settings.API_PREFIX
app.include_router(controller_auth.router, prefix=prefix)
app.include_router(controller_personal.router, prefix=prefix)
app.include_router(controller_habitacion.router, prefix=prefix)
app.include_router(controller_tarea.router, prefix=prefix)
app.include_router(area_router, prefix=prefix)
app.include_router(cargo_router, prefix=prefix)
app.include_router(estado_router, prefix=prefix)


@app.get("/")
def health():
    return {"status": "ok", "app": settings.APP_NAME}
