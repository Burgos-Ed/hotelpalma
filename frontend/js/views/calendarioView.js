/**
 * Vista de Calendario (capa views) — conectada a la API REST.
 * Tareas en su fecha límite, coloreadas por prioridad; clic en día muestra detalle.
 */
import { session } from "../services/sessionService.js";
import { tareasService } from "../services/domainServices.js";
import { openModal, closeModal } from "./modal.js";

const PRIO_CLS = { Alta: "ev-alta", Media: "ev-media", Baja: "ev-baja" };
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
let cal = { mes: new Date().getMonth(), anio: new Date().getFullYear(), tareas: [] };

export async function renderCalendario(container) {
  let tareas = await tareasService.listar();
  if (session.isOperativo() && session.user) {
    tareas = tareas.filter((t) => t.personas.some((p) => p.id === session.user.id));
  }
  cal.tareas = tareas;

  container.innerHTML = `<div class="card">
    <div class="cal-head">
      <div><h3 style="margin:0">Calendario de tareas</h3><div class="c-sub" style="margin:3px 0 0">Cada labor en su fecha límite</div></div>
      <div class="cal-nav"><button id="cPrev">‹</button><span class="cal-month" id="cMonth"></span><button id="cNext">›</button></div>
    </div>
    <div id="calBody"></div>
    <div class="legend-flat">
      <span><i style="background:var(--rose)"></i> Alta</span>
      <span><i style="background:var(--amber)"></i> Media</span>
      <span><i style="background:var(--mint)"></i> Baja</span>
    </div></div>`;

  document.getElementById("cPrev").onclick = () => step(-1, container);
  document.getElementById("cNext").onclick = () => step(1, container);
  draw();
}

function step(d, container) {
  cal.mes += d;
  if (cal.mes < 0) {
    cal.mes = 11;
    cal.anio--;
  }
  if (cal.mes > 11) {
    cal.mes = 0;
    cal.anio++;
  }
  draw();
}

function tareasDelDia(dia) {
  return cal.tareas.filter((t) => {
    if (!t.fecha_limite) return false;
    // fecha_limite ahora es datetime ISO; lo parseamos con Date
    const f = new Date(t.fecha_limite);
    return f.getFullYear() === cal.anio && f.getMonth() === cal.mes && f.getDate() === dia;
  });
}

function draw() {
  document.getElementById("cMonth").textContent = `${MESES[cal.mes]} ${cal.anio}`;
  const dow = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const first = new Date(cal.anio, cal.mes, 1);
  const startDow = (first.getDay() + 6) % 7;
  const days = new Date(cal.anio, cal.mes + 1, 0).getDate();
  const hoy = new Date();

  let html = '<div class="cal-grid">';
  dow.forEach((d) => (html += `<div class="cal-dow">${d}</div>`));
  for (let i = 0; i < startDow; i++) html += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const isToday = d === hoy.getDate() && cal.mes === hoy.getMonth() && cal.anio === hoy.getFullYear();
    const lista = tareasDelDia(d);
    let evs = "";
    lista.slice(0, 3).forEach((t) => {
      evs += `<div class="ev ${PRIO_CLS[t.prioridad]}">${t.titulo}</div>`;
    });
    if (lista.length > 3) evs += `<div class="ev-more">+${lista.length - 3} más</div>`;
    const click = lista.length ? `data-day="${d}" style="cursor:pointer"` : "";
    html += `<div class="cal-cell ${isToday ? "today" : ""} ${lista.length ? "has-ev" : ""}" ${click}>
      <span class="cal-day">${d}</span>${evs}</div>`;
  }
  html += "</div>";
  const body = document.getElementById("calBody");
  body.innerHTML = html;
  body.querySelectorAll("[data-day]").forEach((c) => c.addEventListener("click", () => openDay(+c.dataset.day)));
}

function openDay(dia) {
  const lista = tareasDelDia(dia);
  const cards = lista
    .map(
      (t) => `<div class="day-ticket dt-${t.prioridad.toLowerCase()}">
      <div class="dt-head"><span class="dt-id">#${t.id} · Hab. ${t.id_habitacion}</span>
        <span class="tag t-${t.prioridad.toLowerCase()}">${t.prioridad}</span></div>
      <div class="dt-tipo">${t.titulo}</div>
      <div class="dt-desc">${t.descripcion || "Sin descripción."}</div>
      <div class="dt-foot"><span>👤 ${t.personas.map((p) => p.nombre).join(", ") || "—"}</span><span>${t.estado}</span></div>
    </div>`
    )
    .join("");
  openModal(
    `<div class="modal-head"><h3>Tareas del ${dia} de ${MESES[cal.mes]}</h3><button class="x" id="mClose">✕</button></div>
     <div class="day-list">${cards || '<div class="empty-note">Sin tareas.</div>'}</div>`,
    "540px"
  );
  document.getElementById("mClose").onclick = closeModal;
}
