# Hotel Palma — Sistema de Logística y Mantenimiento

Aplicación web diseñada para optimizar la distribución de tareas en equipos de trabajo a partir de criterios operativos reales: roles, nivel de experiencia, tamaño del equipo y carga laboral actual. A partir de estos factores, el sistema sugiere de forma automatizada a la persona más idónea y con menor saturación para ejecutar cada tarea.

Desarrollado con FastAPI (Python) en el backend, HTML5, CSS3 y JavaScript en el frontend, y Supabase (PostgreSQL) para el almacenamiento y gestión de datos.

Migración del prototipo a una arquitectura real: **frontend** (HTML/CSS/JS en capas)
+ **backend** (FastAPI + PostgreSQL/Supabase) comunicados por **API REST**.

---

## Arquitectura

### Backend — 3 capas + patrón de clase base genérica

```
backend/app/
├── core/                  # transversal: config, BD, seguridad, interfaces, excepciones
│   ├── config.py          # settings (.env)
│   ├── database.py        # engine, sesión, Base declarativa
│   ├── security.py        # hash bcrypt + JWT
│   ├── interfaces.py      # contratos genéricos entre capas (Protocols)
│   └── exceptions.py      # excepciones de dominio
│
├── controller/            # CAPA 1: endpoints + DTOs (request/response)
│   ├── base_controller.py # ← CLASE BASE: genera CRUD REST
│   ├── controllers_basic.py   # entidades que solo heredan (Area, Cargo, Estado)
│   ├── controller_*.py        # entidades con lógica (habitacion, tarea, personal, auth)
│   └── schemas_*.py           # DTOs Pydantic
│
├── services/              # CAPA 2: entidades ORM + lógica de negocio
│   ├── base_service.py    # ← CLASE BASE: CRUD + hooks (before_create/update/delete)
│   ├── entities.py        # entidades ORM (todas las tablas)
│   ├── services_basic.py  # servicios que solo heredan
│   └── service_*.py       # servicios con lógica propia
│
└── infra/                 # CAPA 3: acceso a datos
    ├── base_repository.py # ← CLASE BASE: CRUD contra la BD
    ├── repositories_basic.py  # repos que solo heredan
    └── repository_*.py        # repos con consultas propias
```

**El patrón de clase base (estilo .NET):** cada capa tiene una clase base que implementa
el CRUD genérico. Las entidades que solo necesitan CRUD heredan sin escribir nada y se
agrupan en un único archivo (`*_basic.py`). Las que tienen lógica adicional tienen su
propio archivo y extienden la base mediante hooks o métodos nuevos.

Flujo de una petición:
`HTTP → controller (DTO) → service (lógica) → repository (BD) → PostgreSQL`

### Frontend — JS en capas

```
frontend/
├── index.html             # solo estructura
├── css/styles.css         # estilos
└── js/
    ├── core/              # http.js (cliente REST), app.js (arranque)
    ├── api/               # resourceClient.js (genérico) + clients.js
    ├── services/          # sessionService.js, domainServices.js (lógica)
    └── views/             # una vista por pantalla
```

`vista → service → cliente API → fetch → backend`

---

## Puesta en marcha

### 1. Base de datos (Supabase)
Crea un proyecto en Supabase y copia la cadena de conexión (URI).

### 2. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env          # edita DATABASE_URL y JWT_SECRET
#   DATABASE_URL=postgresql+psycopg://postgres:PASS@db.PROJ.supabase.co:5432/postgres

# migraciones
alembic revision --autogenerate -m "init"
alembic upgrade head

# datos iniciales (admin: gerente@hotelpalma.co / admin123)
python -m app.seed

# servidor
uvicorn app.main:app --reload

python -m uvicorn app.main:app --reload
```
API en `http://localhost:8000` · documentación interactiva en `http://localhost:8000/docs`.

### 3. Frontend
```bash
cd frontend
python -m http.server 5500    # o cualquier servidor estático
```
Abre `http://localhost:5500`. Si el backend no está en `localhost:8000`, edita
`window.API_BASE` en `index.html`.

---

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login, devuelve JWT |
| GET/POST/PUT/DELETE | `/api/habitaciones` | CRUD habitaciones |
| GET/POST/PUT/DELETE | `/api/tareas` | CRUD tareas |
| PATCH | `/api/tareas/{id}/estado` | Cambiar estado |
| GET/POST | `/api/tareas/{id}/observaciones` | Bitácora |
| GET/POST/PUT/DELETE | `/api/personal` | CRUD operarios (POST genera credenciales) |
| GET/POST/PUT/DELETE | `/api/areas`, `/api/cargos`, `/api/estados` | CRUD básicos |

---

## Notas
- Las contraseñas se guardan con hash bcrypt; el JWT usa `JWT_SECRET` del `.env`.
- Reglas de negocio en los servicios: número de habitación único, no eliminar habitación
  con tickets activos, generación automática de correo/contraseña, etc.
- El control de acceso por rol (admin/supervisor/operativo) está en el front
  (`sessionService.js`) y debe reforzarse en el backend con dependencias de autorización
  sobre los endpoints sensibles (siguiente iteración).
