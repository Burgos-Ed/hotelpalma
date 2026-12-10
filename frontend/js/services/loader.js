/**
 * Bloqueador de carga (capa services).
 * Overlay centrado (oscurece la pantalla + círculo giratorio + "Cargando…")
 * que bloquea la interacción mientras hay comunicación con la API.
 *
 * Está conectado a la capa HTTP (core/http.js), así que cubre TODAS las
 * operaciones con el backend sin excepción: traer, subir, editar, eliminar.
 *
 * Para no parpadear en respuestas instantáneas, el overlay solo aparece si la
 * operación tarda más de UMBRAL_MS (retardo de aparición). Si el backend
 * responde antes, no se muestra nada.
 */
import { registrarCargaHooks } from "../core/http.js";

const UMBRAL_MS = 120; // por debajo de esto, un humano no alcanza a percibirlo

let overlay = null;
let activas = 0;         // nº de peticiones en curso
let timerAparicion = null;

function crear() {
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.className = "load-overlay";
  overlay.innerHTML = `
    <div class="load-card">
      <div class="load-spin"></div>
      <div class="load-txt">Cargando…</div>
    </div>`;
  document.body.appendChild(overlay);
  return overlay;
}

function mostrarYa() {
  crear().classList.add("show");
}
function ocultarYa() {
  if (overlay) overlay.classList.remove("show");
}

/** Marca el inicio de una operación con el API. */
export function inicioCarga() {
  activas++;
  // si es la primera, arranca el temporizador de aparición (no muestra aún)
  if (activas === 1 && timerAparicion == null) {
    timerAparicion = setTimeout(() => {
      timerAparicion = null;
      if (activas > 0) mostrarYa();
    }, UMBRAL_MS);
  }
}

/** Marca el fin de una operación con el API. */
export function finCarga() {
  activas = Math.max(0, activas - 1);
  if (activas === 0) {
    // cancela la aparición pendiente (si respondió antes del umbral)
    if (timerAparicion != null) {
      clearTimeout(timerAparicion);
      timerAparicion = null;
    }
    ocultarYa();
  }
}

/**
 * Envuelve una operación async con el bloqueador. Útil cuando quieres que el
 * overlay siga visible hasta que TERMINE todo (incluida la actualización de la
 * lista posterior), no solo la petición HTTP.
 */
export async function withLoading(fn) {
  inicioCarga();
  try {
    return await fn();
  } finally {
    finCarga();
  }
}

// Conecta el bloqueador a TODAS las llamadas HTTP: cada petición marca
// inicio/fin automáticamente, sin que las vistas tengan que envolver nada.
registrarCargaHooks({ start: inicioCarga, end: finCarga });
