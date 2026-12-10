/**
 * Notificaciones simuladas (toasts) — capa services.
 * Muestra avisos flotantes en la esquina. No usa backend real; simula las
 * notificaciones del sistema por: asignación de tarea, requerimiento de
 * validación y habitación disponible.
 */
let contenedor = null;

function host() {
  if (!contenedor) {
    contenedor = document.createElement("div");
    contenedor.className = "toast-host";
    document.body.appendChild(contenedor);
  }
  return contenedor;
}

const ICONOS = {
  asignacion: "📋",
  validacion: "✅",
  habitacion: "🛏️",
  info: "🔔",
};

/**
 * Muestra un toast.
 * @param {string} titulo
 * @param {string} mensaje
 * @param {"asignacion"|"validacion"|"habitacion"|"info"} tipo
 */
export function notificar(titulo, mensaje, tipo = "info") {
  const el = document.createElement("div");
  el.className = `toast toast-${tipo}`;
  el.innerHTML = `
    <span class="toast-ico">${ICONOS[tipo] || ICONOS.info}</span>
    <div class="toast-body">
      <div class="toast-title">${titulo}</div>
      <div class="toast-msg">${mensaje}</div>
    </div>
    <button class="toast-x" aria-label="cerrar">✕</button>`;
  el.querySelector(".toast-x").onclick = () => cerrar(el);
  host().appendChild(el);
  // aparecer
  requestAnimationFrame(() => el.classList.add("show"));
  // auto-cerrar
  setTimeout(() => cerrar(el), 5000);
}

function cerrar(el) {
  el.classList.remove("show");
  setTimeout(() => el.remove(), 250);
}

// Atajos semánticos usados por las vistas
export const notify = {
  asignacion: (personas) =>
    notificar(
      "Tarea asignada",
      personas.length
        ? `Se notificó a ${personas.join(", ")} de su nueva tarea.`
        : "La tarea fue creada sin personal asignado.",
      "asignacion"
    ),
  validacion: (titulo) =>
    notificar("Requiere validación", `La tarea “${titulo}” está lista para validar.`, "validacion"),
  habitacionLibre: (numero) =>
    notificar("Habitación disponible", `La habitación ${numero} quedó disponible.`, "habitacion"),
};
