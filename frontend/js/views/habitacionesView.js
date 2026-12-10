/**
 * Vista de Habitaciones — esquema actualizado (esta_disponible / esta_uso).
 * Crear/editar/eliminar con modal. La disponibilidad se recalcula sola en el
 * backend según las tareas; aquí se puede marcar "en uso" (huésped).
 */
import { session } from "../services/sessionService.js";
import { habitacionesService, tareasService } from "../services/domainServices.js";
import { openModal, closeModal } from "./modal.js";
import { withLoading } from "../services/loader.js";
import { PRIO_CLS } from "./tareasView.js";

const CATEGORIAS = ["Sencilla", "Doble", "Familiar", "Suite", "Suite Presidencial"];

function estadoLabel(h) {
  if (h.en_trabajo) return "En trabajo";
  if (h.esta_uso) return "Ocupada";
  return h.esta_disponible ? "Disponible" : "No disponible";
}
function estadoClase(h) {
  if (h.en_trabajo) return "r-working";
  if (h.esta_uso) return "r-busy";
  return h.esta_disponible ? "r-free" : "r-blocked";
}

export async function renderHabitaciones(container) {
  const habitaciones = await habitacionesService.listar();
  const admin = session.isAdmin();

  const mapa = habitaciones
    .map((h) => {
      const work = h.en_trabajo ? '<span class="room-work">🛠</span>' : "";
      const badge = h.tickets_activos > 0 ? `<span class="room-badge">${h.tickets_activos}</span>` : "";
      return `<div class="room ${estadoClase(h)} clickable" data-room="${h.id}">
        ${badge}${work}${h.numero}<small>${estadoLabel(h)}</small></div>`;
    })
    .join("");

  let adminTable = "";
  if (admin) {
    const rows = habitaciones
      .map(
        (h) => `<tr>
        <td><b>${h.numero}</b></td><td>${h.categoria}</td>
        <td>${h.esta_disponible ? "Sí" : "No"}</td>
        <td>${h.esta_uso ? "🛏️ Sí" : "No"}</td>
        <td>${h.en_trabajo ? "🛠 Sí" : "No"}</td>
        <td>${h.tickets_total} total · ${h.tickets_activos} activos</td>
        <td class="acciones-col">
          <button class="edit-btn" data-edit="${h.id}">✎ Editar</button>
          <button class="del-btn" data-del="${h.id}">🗑 Eliminar</button>
        </td></tr>`
      )
      .join("");
    adminTable = `<div class="card mb">
      <h3>Gestión de habitaciones <button class="create-btn" id="newRoom">＋ Registrar</button></h3>
      <div class="c-sub">La disponibilidad se ajusta automáticamente según las tareas activas.</div>
      <table><thead><tr><th>N°</th><th>Tipo</th><th>Disponible</th><th>En uso</th><th>Trabajo</th><th>Tickets</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }

  container.innerHTML = `${adminTable}
    <div class="card"><h3>Mapa de habitaciones</h3>
    <div class="c-sub">Toca una habitación para ver sus tareas asignadas.</div>
    <div class="rooms">${mapa}</div></div>`;

  // clic en habitación → modal con sus tareas (todos los roles)
  container.querySelectorAll("[data-room]").forEach((el) =>
    el.addEventListener("click", () => openRoomTickets(+el.dataset.room, habitaciones))
  );

  if (admin) wireAdmin(container, habitaciones);
}

// Modal con las tareas asignadas a una habitación (igual que en el dashboard).
async function openRoomTickets(idHab, habitaciones) {
  const hab = habitaciones.find((h) => h.id === idHab);
  if (!hab) return;
  let tickets;
  try {
    const tareas = await withLoading(() => tareasService.listar());
    tickets = tareas.filter((t) => t.id_habitacion === idHab);
  } catch (e) { return alert(e.message); }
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
         <small>${trabajando ? `${activos} tarea(s) activa(s).` : "No hay tareas activas en esta habitación."}</small>
       </div>
     </div>
     <label class="m-lbl">Tareas de la habitación</label>
     <div class="c-sub" style="margin:0 0 10px">${tickets.length} en total · ${activos} activa(s)</div>
     ${body}`,
    "560px"
  );
  document.getElementById("mClose").onclick = closeModal;
}

function wireAdmin(container, habitaciones) {
  container.querySelector("#newRoom")?.addEventListener("click", () => openForm(container));
  container.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => openForm(container, habitaciones.find((h) => h.id === +b.dataset.edit)))
  );
  container.querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", () => confirmDelete(container, habitaciones.find((h) => h.id === +b.dataset.del)))
  );
}

function catOptions(sel) {
  return CATEGORIAS.map((c) => `<option ${sel === c ? "selected" : ""}>${c}</option>`).join("");
}

function openForm(container, hab = null) {
  openModal(
    `<div class="modal-head">
       <h3>${hab ? "Editar habitación" : "Registrar habitación"}</h3>
       <button class="x" id="mClose">✕</button>
     </div>

     <label class="m-lbl">Número de habitación</label>
     <input id="h_num" type="number" placeholder="Ej: 101" value="${hab ? hab.numero : ""}" ${hab ? "disabled" : ""}>
     ${hab ? '<div class="c-sub" style="margin-top:4px">El número no se puede cambiar.</div>' : ""}

     <label class="m-lbl">Tipo / Categoría</label>
     <select id="h_cat">${catOptions(hab ? hab.categoria : "Sencilla")}</select>

     <label class="check-row" style="margin-top:14px">
       <input type="checkbox" id="h_uso" ${hab && hab.esta_uso ? "checked" : ""}>
       <span>Ocupada por un huésped (en uso)</span>
     </label>
     <div class="c-sub" style="margin-top:6px">La disponibilidad por tareas se calcula sola; aquí solo marcas si hay huésped.</div>

     <div class="modal-foot">
       <button class="m-cancel" id="mCancel">Cancelar</button>
       <button class="m-save" id="mSave">${hab ? "Guardar cambios" : "Registrar"}</button>
     </div>`,
    "440px"
  );

  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mSave").onclick = async () => {
    const categoria = document.getElementById("h_cat").value;
    const esta_uso = document.getElementById("h_uso").checked;
    let numero = null;
    if (!hab) {
      numero = parseInt(document.getElementById("h_num").value, 10);
      if (!numero) return alert("Indica el número de la habitación.");
    }
    try {
      await withLoading(async () => {
        if (hab) {
          await habitacionesService.actualizar(hab.id, { categoria, esta_uso });
        } else {
          await habitacionesService.crear({ numero, categoria, esta_uso });
        }
        closeModal();
        await renderHabitaciones(container);
      });
    } catch (e) {
      alert(e.message);
    }
  };
}

function confirmDelete(container, hab) {
  openModal(
    `<div class="modal-head"><h3>Eliminar habitación</h3><button class="x" id="mClose">✕</button></div>
     <p class="c-sub">¿Eliminar la <b>habitación ${hab.numero}</b>? Esta acción no se puede deshacer.</p>
     <div class="modal-foot">
       <button class="m-cancel" id="mCancel">Cancelar</button>
       <button class="m-save danger" id="mDel">Sí, eliminar</button>
     </div>`,
    "420px"
  );
  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mDel").onclick = async () => {
    try {
      await withLoading(async () => {
        await habitacionesService.eliminar(hab.id);
        closeModal();
        await renderHabitaciones(container);
      });
    } catch (e) {
      alert(e.message);
    }
  };
}
