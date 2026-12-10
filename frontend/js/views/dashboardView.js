/**
 * Vista de Dashboard — esquema actualizado.
 * KPIs (incluye tiempo promedio de ejecución), torta de prioridades por persona,
 * carga del equipo y mapa de calor de habitaciones (esta_disponible / esta_uso).
 */
import { tareasService, habitacionesService, personalService } from "../services/domainServices.js";
import { session } from "../services/sessionService.js";
import { openModal, closeModal } from "./modal.js";
import { PRIO_CLS } from "./tareasView.js";

const PRIO_COLOR = { Alta: "#ef6e7d", Media: "#f0b54a", Baja: "#5fd0a8" };
let pieData = { tareas: [], persona: "all" };
let dashTareas = []; // cache para el modal de habitación

function estadoClase(h) {
  if (h.en_trabajo) return "r-working";
  if (h.esta_uso) return "r-busy";
  return h.esta_disponible ? "r-free" : "r-blocked";
}
function estadoLabel(h) {
  if (h.en_trabajo) return "En trabajo";
  if (h.esta_uso) return "Ocupada";
  return h.esta_disponible ? "Disponible" : "No disp.";
}

// formatea minutos como "2 h 35 min"
function fmtHM(min) {
  if (min == null) return "—";
  const h = Math.floor(min / 60), m = min % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

export async function renderDashboard(container) {
  const [tareas, habitaciones, personal] = await Promise.all([
    tareasService.listar(),
    habitacionesService.listar(),
    personalService.listar(),
  ]);
  pieData.tareas = tareas;
  dashTareas = tareas;

  const puedeGestionar = session.canManage && session.canManage();

  const activas = tareas.filter((t) => t.estado !== "Completada");
  const alta = activas.filter((t) => t.prioridad === "Alta").length;
  const porValidar = tareas.filter((t) => t.estado === "Por validar").length;
  const disponibles = habitaciones.filter((h) => h.esta_disponible && !h.esta_uso && !h.en_trabajo).length;

  // tiempo promedio de ejecución sobre tareas completadas con medición
  const conTiempo = tareas.filter((t) => t.minutos_ejecucion != null);
  const promedio = conTiempo.length
    ? Math.round(conTiempo.reduce((s, t) => s + t.minutos_ejecucion, 0) / conTiempo.length)
    : null;

  const kpis = `<div class="kpis">
    ${kpi("Tareas activas", activas.length, "var(--sky)")}
    ${kpi("Prioridad alta", alta, "var(--rose)")}
    ${kpi("Por validar", porValidar, "var(--amber)")}
    ${kpi("Habitaciones libres", disponibles, "var(--mint)")}
    ${kpi("Tiempo prom.", fmtHM(promedio), "var(--violet)")}
  </div>`;

  const bars = personal
    .map((p) => {
      const n = activas.filter((t) => t.personas.some((x) => x.id === p.id)).length;
      return `<div class="bl-row"><span class="nm">${p.nombre} ${p.apellidos || ""}</span>
        <div class="bar"><i style="width:${Math.min(100, (n / 5) * 100)}%"></i></div><span class="vv">${n} tareas</span></div>`;
    })
    .join("");

  const rooms = habitaciones
    .map((h) => {
      const nTickets = tareas.filter((t) => t.id_habitacion === h.id && t.estado !== "Completada").length;
      const badge = nTickets > 0 ? `<span class="room-badge">${nTickets}</span>` : "";
      const work = nTickets > 0 ? `<span class="room-work" title="Trabajo en curso">🛠</span>` : "";
      const click = puedeGestionar ? `data-room="${h.id}"` : "";
      const cls = `${estadoClase(h)} ${puedeGestionar ? "clickable" : ""}`;
      return `<div class="room ${cls}" ${click}>${badge}${work}${h.numero}<small>${estadoLabel(h)}</small></div>`;
    })
    .join("");

  const pista = puedeGestionar
    ? `<div class="c-sub" style="margin-top:8px">› Toca una habitación para ver sus tareas.</div>`
    : "";

  container.innerHTML = `${kpis}
    <div class="grid g-2 mb">
      <div class="card"><h3>Tickets por prioridad</h3><div class="c-sub">Tareas activas por nivel de urgencia</div>
        <div id="pieHost">${pieCard(personal)}</div></div>
      <div class="card"><h3>Carga del equipo</h3><div class="c-sub">Tareas activas por operativo</div>
        <div class="barline">${bars}</div></div>
    </div>
    <div class="card"><h3>Mapa de calor de habitaciones</h3><div class="rooms">${rooms}</div>${pista}</div>`;

  wirePie(container, personal);

  // clic en habitación → modal con sus tareas (solo admin/supervisor)
  container.querySelectorAll("[data-room]").forEach((el) =>
    el.addEventListener("click", () => openRoomTickets(+el.dataset.room, habitaciones))
  );
}

// Modal: tareas agendadas de una habitación (vista rápida desde el dashboard)
function openRoomTickets(idHab, habitaciones) {
  const hab = habitaciones.find((h) => h.id === idHab);
  if (!hab) return;
  const tickets = dashTareas.filter((t) => t.id_habitacion === idHab);
  const activos = tickets.filter((t) => t.estado !== "Completada").length;

  let body;
  if (!tickets.length) {
    body = `<div class="empty-note" style="padding:18px 0">Esta habitación no tiene tareas registradas.</div>`;
  } else {
    const rows = tickets
      .map((t) => {
        const personasTxt = t.personas.map((p) => p.nombre).join(", ") || "—";
        return `<tr>
          <td><b>#${t.id}</b></td>
          <td>${t.titulo}</td>
          <td><span class="tag ${PRIO_CLS[t.prioridad]}">${t.prioridad}</span></td>
          <td>${personasTxt}</td>
          <td><span class="badge-estado">${t.estado}</span></td>
        </tr>`;
      })
      .join("");
    body = `<table style="margin-top:6px"><thead><tr>
      <th>ID</th><th>Labor</th><th>Prioridad</th><th>Asignado</th><th>Estado</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
  }

  const trabajando = activos > 0;
  openModal(
    `<div class="modal-head">
       <h3>Habitación ${hab.numero} · ${hab.categoria}</h3>
       <button class="x" id="mClose">✕</button>
     </div>
     <div class="work-check ${trabajando ? "on" : ""}">
       <span class="wc-box">${trabajando ? "✓" : ""}</span>
       <div>
         <b>${trabajando ? "Trabajo en curso" : "Sin trabajo activo"}</b>
         <small>${trabajando ? `${activos} tarea(s) activa(s). La habitación figura como no disponible.` : "No hay tareas activas en esta habitación."}</small>
       </div>
     </div>
     <label class="m-lbl">Tareas de la habitación</label>
     <div class="c-sub" style="margin:0 0 10px">${tickets.length} en total · ${activos} activa(s)</div>
     ${body}`,
    "560px"
  );
  document.getElementById("mClose").onclick = closeModal;
}

function kpi(label, val, color) {
  return `<div class="kpi"><div class="k-lbl"><span class="dot" style="background:${color}"></span>${label}</div>
    <div class="k-val">${val}</div></div>`;
}

function pieCard(personal) {
  const lista =
    pieData.persona === "all"
      ? pieData.tareas.filter((t) => t.estado !== "Completada")
      : pieData.tareas.filter((t) => t.estado !== "Completada" && t.personas.some((p) => p.id === pieData.persona));
  const counts = { Alta: 0, Media: 0, Baja: 0 };
  lista.forEach((t) => counts[t.prioridad]++);
  const seg = personal
    .map((p) => `<button data-pie="${p.id}" class="${pieData.persona === p.id ? "on" : ""}">${p.nombre}</button>`)
    .join("");
  const total = counts.Alta + counts.Media + counts.Baja || 1;
  const legend = ["Alta", "Media", "Baja"]
    .map(
      (k) =>
        `<div class="leg-row"><span class="sw" style="background:${PRIO_COLOR[k]}"></span>${k}
        <span class="lv">${counts[k]}</span><span class="lp">${Math.round((counts[k] / total) * 100)}%</span></div>`
    )
    .join("");
  return `<div class="seg"><button data-pie="all" class="${pieData.persona === "all" ? "on" : ""}">Todo el equipo</button>${seg}</div>
    <div class="pie-wrap">${pieSVG(counts)}<div class="legend">${legend}</div></div>`;
}

function pieSVG(counts) {
  const total = counts.Alta + counts.Media + counts.Baja;
  const R = 58, C = 2 * Math.PI * R;
  if (!total)
    return `<svg width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="58" fill="none" stroke="#1d2840" stroke-width="22"/>
      <text x="70" y="74" text-anchor="middle" class="center-num">0</text></svg>`;
  let off = 0, segs = "";
  ["Alta", "Media", "Baja"].forEach((k) => {
    const len = (counts[k] / total) * C;
    if (counts[k] > 0)
      segs += `<circle cx="70" cy="70" r="58" fill="none" stroke="${PRIO_COLOR[k]}" stroke-width="22"
        stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
    off += len;
  });
  return `<svg width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="58" fill="none" stroke="#1d2840" stroke-width="22"/>${segs}
    <text x="70" y="74" text-anchor="middle" class="center-num">${total}</text></svg>`;
}

function wirePie(container, personal) {
  container.querySelectorAll("[data-pie]").forEach((b) =>
    b.addEventListener("click", () => {
      pieData.persona = b.dataset.pie === "all" ? "all" : +b.dataset.pie;
      container.querySelector("#pieHost").innerHTML = pieCard(personal);
      wirePie(container, personal);
    })
  );
}
