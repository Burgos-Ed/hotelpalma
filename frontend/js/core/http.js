/**
 * Cliente HTTP base — capa de comunicación con la API REST.
 * Centraliza fetch, token JWT, manejo de errores y base URL.
 *
 * Notifica a los "hooks" registrados el inicio/fin de cada petición, para que
 * el bloqueador de carga (services/loader.js) pueda mostrar el overlay en TODAS
 * las operaciones sin que cada vista tenga que hacer nada.
 */
export const API_BASE = window.API_BASE || "http://localhost:8000/api";

const TOKEN_KEY = "hp_token";

// hooks de carga (los registra loader.js). Se guardan en arrays por si en el
// futuro hay más de un suscriptor.
const onStart = [];
const onEnd = [];
export function registrarCargaHooks({ start, end }) {
  if (start) onStart.push(start);
  if (end) onEnd.push(end);
}

export function setToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}
export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

async function request(method, path, body) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  onStart.forEach((fn) => fn());
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
    });

    if (res.status === 204) return null;

    let data = null;
    try {
      data = await res.json();
    } catch {
      /* respuesta sin cuerpo */
    }

    if (!res.ok) {
      const msg = (data && (data.detail || data.message)) || `Error ${res.status}`;
      throw new ApiError(msg, res.status, data);
    }
    return data;
  } finally {
    onEnd.forEach((fn) => fn());
  }
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const http = {
  get: (path) => request("GET", path),
  post: (path, body) => request("POST", path, body),
  put: (path, body) => request("PUT", path, body),
  patch: (path, body) => request("PATCH", path, body),
  del: (path) => request("DELETE", path),
};
