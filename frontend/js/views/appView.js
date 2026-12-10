/**
 * Vista raíz de la aplicación (capa views).
 * Construye la navegación según el rol y enruta a cada vista.
 *
 * Cada vista vive en su propio módulo y exporta render(container).
 * Aquí se cablea el menú; las vistas consumen los servicios del front,
 * que a su vez llaman a la API REST.
 */
import { session } from "../services/sessionService.js";
import "../services/loader.js"; // registra el bloqueador de carga en la capa HTTP
import { renderHabitaciones } from "./habitacionesView.js";
import { renderTareas, renderValidar } from "./tareasView.js";
import { renderOperarios } from "./operariosView.js";
import { renderDashboard } from "./dashboardView.js";
import { renderCalendario } from "./calendarioView.js";

const NAV = {
  admin: ["dashboard", "tareas", "operarios", "habitaciones", "calendario"],
  supervisor: ["validar", "tareas", "habitaciones", "calendario"],
  operativo: ["mistareas", "calendario"],
};

const LABELS = {
  dashboard: "Dashboard",
  validar: "Validar tareas",
  asignar: "Asignar tareas",
  tareas: "Tareas",
  mistareas: "Mis labores",
  operarios: "Operarios",
  habitaciones: "Habitaciones",
  calendario: "Calendario",
};

let current = null;

export function mountApp(user) {
  current = user;
  const nav = NAV[user.rol] || ["tareas"];
  const navWrap = document.getElementById("navWrap");
  navWrap.innerHTML = nav
    .map((k, i) => `<button class="nav-item ${i ? "" : "active"}" data-view="${k}">${LABELS[k]}</button>`)
    .join("");
  navWrap.querySelectorAll(".nav-item").forEach((b) =>
    b.addEventListener("click", () => {
      navWrap.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
      b.classList.add("active");
      route(b.dataset.view);
    })
  );
  document.getElementById("meName").textContent = `${user.nombre} ${user.apellidos || ""}`.trim();
  document.getElementById("meRole").textContent = user.rol;
  document.getElementById("logoutBtn").addEventListener("click", () => {
    session.logout();
    location.reload();
  });
  route(nav[0]);
}

async function route(view) {
  const c = document.getElementById("views");
  document.getElementById("viewTitle").textContent = LABELS[view] || view;
  // No ponemos "Cargando…" dentro de la ventana: el overlay global (círculo
  // centrado + oscurecido) se muestra solo mientras la vista trae sus datos.
  try {
    if (view === "habitaciones") return await renderHabitaciones(c);
    if (view === "validar") return await renderValidar(c);
    if (view === "tareas" || view === "mistareas" || view === "asignar")
      return await renderTareas(c, view);
    if (view === "operarios") return await renderOperarios(c);
    if (view === "dashboard") return await renderDashboard(c);
    if (view === "calendario") return await renderCalendario(c);
    c.innerHTML = `<div class="card"><div class="c-sub">Vista "${LABELS[view]}".</div></div>`;
  } catch (e) {
    c.innerHTML = `<div class="card"><div class="empty-note">Error: ${e.message}</div></div>`;
  }
}
