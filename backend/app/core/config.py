"""
Configuración central de la aplicación.
Lee variables de entorno (.env) usando pydantic-settings.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Base de datos (Supabase / PostgreSQL) ---
    # Ejemplo Supabase: postgresql+psycopg://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/hotelpalma"

    # --- Seguridad / JWT ---
    JWT_SECRET: str = "4087f370028eeed3a0c1fc8069d0890a75b26675d4b3e736b851bd2cbae817abcb820d5cc26a94b792cc0c54020c927e215dcdc9ae7789320122ad928638310e"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 8  # 8 horas

    # --- App ---
    APP_NAME: str = "Hotel Palma API"
    API_PREFIX: str = "/api"
    # Orígenes permitidos para CORS (el front). Coma-separados en .env si hace falta.
    CORS_ORIGINS: str = "*"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
