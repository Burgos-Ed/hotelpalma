/**
 * Vista de Tareas — esquema y lógica actualizados.
 * - Crear/editar con modal: título, prioridad, habitación, área, fecha límite
 *   (datetime), tiempo esperado, descripción y ASIGNACIÓN AUTOMÁTICA SUGERIDA.
 * - Filtros EXCLUYENTES: prioridad, estado, persona y rango de fechas.
 * - Aprobar / Rechazar (validación). Rechazar vuelve a Pendiente + prioridad Alta.
 * - Columna de tiempo de ejecución (h/min). DATETIME visible.
 * - Notificaciones simuladas por asignación / validación / habitación libre.
 */
import { session } from "../services/sessionService.js";
import { tareasService } from "../services/domainServices.js";
import { habitacionesApi, personalApi, areasApi } from "../api/clients.js";
import { openModal, closeModal } from "./modal.js";
import { notify } from "../services/notify.js";
import { withLoading } from "../services/loader.js";

export const PRIO_CLS = { Alta: "t-alta", Media: "t-media", Baja: "t-baja" };
const ESTADOS = ["Pendiente", "En progreso", "Por validar", "Completada"];
const PRIORIDADES = ["Alta", "Media", "Baja"];

let filtro = { prioridad: "", estado: "", persona: "", desde: "", hasta: "" };
let habitaciones = [];
let personal = [];
let areas = [];

export async function renderTareas(container, vista) {
  const [tareas, habs, pers, ars] = await Promise.all([
    tareasService.listar(),
    habitacionesApi.list(),
    personalApi.list(),
    areasApi.list(),
  ]);
  habitaciones = habs;
  personal = pers;
  areas = ars;

  let lista = tareas;
  if (vista === "mistareas" && session.user) {
    lista = lista.filter((t) => t.personas.some((p) => p.id === session.user.id));
  }
  // filtro EXCLUYENTE
  lista = tareasService.filtrar(lista, filtro);

  const puedeGestionar = session.canManage();
  const puedeEditarEstado = puedeGestionar || vista === "mistareas";

  // Estados que puede seleccionar el OPERARIO: no puede marcar "Completada".
  // El operario avanza hasta "Por validar"; el supervisor decide con aprobar/rechazar.
  const ESTADOS_OPERARIO = ["Pendiente", "En progreso", "Por validar"];

  const rows = lista
    .map((t) => {
      const personasTxt = t.personas.map((p) => p.nombre).join(", ") || "—";
      // el supervisor/admin ve todos los estados; el operario, sin "Completada"
      const estadosDisponibles = puedeGestionar ? ESTADOS : ESTADOS_OPERARIO;
      // si la tarea ya está Completada, el operario solo la ve como texto (no la reabre)
      const operarioNoEdita = !puedeGestionar && t.estado === "Completada";
      const estadoCell = (puedeEditarEstado && !operarioNoEdita)
        ? `<select class="cell-select" data-estado="${t.id}">${estadosDisponibles.map(
            (e) => `<option ${e === t.estado ? "selected" : ""}>${e}</option>`
          ).join("")}</select>`
        : `<span class="badge-estado">${t.estado}</span>`;

      // acciones de validación cuando está "Por validar"
      let validar = "";
      if (puedeGestionar && t.estado === "Por validar") {
        validar = `
          <button class="ok-btn" data-aprobar="${t.id}">✓ Aprobar</button>
          <button class="no-btn" data-rechazar="${t.id}">✕ Rechazar</button>`;
      }
      const acciones = puedeGestionar
        ? `<td class="acciones-col">
             <button class="edit-btn" data-edit="${t.id}">✎</button>
             <button class="del-btn" data-del="${t.id}">🗑</button>
             ${validar}
           </td>`
        : "";

      return `<tr class="t-row">
        <td class="t-click" data-detalle="${t.id}"><b>#${t.id}</b></td>
        <td class="t-click" data-detalle="${t.id}">Hab. ${habNumero(t.id_habitacion)}</td>
        <td class="t-click" data-detalle="${t.id}">${t.titulo} <span class="t-arrow">›</span></td>
        <td class="t-click" data-detalle="${t.id}"><span class="tag ${PRIO_CLS[t.prioridad]}">${t.prioridad}</span></td>
        <td class="t-click" data-detalle="${t.id}">${personasTxt}</td>
        <td>${estadoCell}</td>
        <td class="fecha-col t-click" data-detalle="${t.id}">${fmtFecha(t.fecha_creacion)}</td>
        <td>${t.tiempo_ejecucion_str || "—"}</td>
        ${acciones}</tr>`;
    })
    .join("");

  const btnCrear = puedeGestionar
    ? `<button class="create-btn" id="newTask">＋ Crear tarea</button>`
    : "";

  const cuerpo = lista.length
    ? `<table>
        <thead><tr>
          <th>ID</th><th>Hab.</th><th>Labor</th><th>Prioridad</th>
          <th>Asignado</th><th>Estado</th><th>Creada</th><th>Tiempo</th>
          ${puedeGestionar ? "<th></th>" : ""}
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`
    : `<div class="empty-note">No hay tickets bajo estos criterios.</div>`;

  container.innerHTML = `<div class="card">
    <h3>Tareas ${btnCrear}</h3>
    <div class="c-sub">Gestiona las labores de mantenimiento y aseo del hotel.</div>
    ${barraFiltros()}
    ${cuerpo}
  </div>`;

  wire(container, vista);
}

// ---------- barra de filtros ----------
function barraFiltros() {
  const activo = filtro.prioridad || filtro.estado || filtro.persona || filtro.desde || filtro.hasta;
  return `<div class="filterbar">
    <select id="fPrio" class="filter-select">
      <option value="">Todas las prioridades</option>
      ${PRIORIDADES.map((p) => `<option ${filtro.prioridad === p ? "selected" : ""}>${p}</option>`).join("")}
    </select>
    <select id="fEstado" class="filter-select">
      <option value="">Todos los estados</option>
      ${ESTADOS.map((e) => `<option ${filtro.estado === e ? "selected" : ""}>${e}</option>`).join("")}
    </select>
    <select id="fPersona" class="filter-select">
      <option value="">Todo el personal</option>
      ${personal.map((p) => `<option value="${p.id}" ${filtro.persona === p.id ? "selected" : ""}>${p.nombre} ${p.apellidos || ""}</option>`).join("")}
    </select>
    <label class="filter-date">Desde <input type="date" id="fDesde" value="${filtro.desde}"></label>
    <label class="filter-date">Hasta <input type="date" id="fHasta" value="${filtro.hasta}"></label>
    ${activo ? `<button class="filter-clear" id="fClear">✕ Limpiar</button>` : ""}
  </div>`;
}

// ---------- helpers ----------
function habNumero(id) {
  const h = habitaciones.find((x) => x.id === id);
  return h ? h.numero : id;
}
function habOptions(selId) {
  return habitaciones
    .map((h) => `<option value="${h.id}" ${selId === h.id ? "selected" : ""}>Hab. ${h.numero} — ${h.categoria}</option>`)
    .join("");
}
function areaOptions(selId) {
  return `<option value="">— Sin área —</option>` + areas
    .map((a) => `<option value="${a.id}" ${selId === a.id ? "selected" : ""}>${a.nombre}</option>`)
    .join("");
}
function fmtFecha(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function esc(s) {
  return String(s).replace(/"/g, "&quot;");
}

// ---------- eventos ----------
function wire(container, vista) {
  const rerender = () => renderTareas(container, vista);

  container.querySelector("#fPrio")?.addEventListener("change", (e) => { filtro.prioridad = e.target.value; rerender(); });
  container.querySelector("#fEstado")?.addEventListener("change", (e) => { filtro.estado = e.target.value; rerender(); });
  container.querySelector("#fPersona")?.addEventListener("change", (e) => { filtro.persona = e.target.value ? +e.target.value : ""; rerender(); });
  container.querySelector("#fDesde")?.addEventListener("change", (e) => { filtro.desde = e.target.value; rerender(); });
  container.querySelector("#fHasta")?.addEventListener("change", (e) => { filtro.hasta = e.target.value; rerender(); });
  container.querySelector("#fClear")?.addEventListener("click", () => {
    filtro = { prioridad: "", estado: "", persona: "", desde: "", hasta: "" };
    rerender();
  });

  container.querySelector("#newTask")?.addEventListener("click", () => openForm(container, vista));

  // clic en la fila (columnas ID→fecha) abre el detalle con comentarios
  container.querySelectorAll("[data-detalle]").forEach((el) =>
    el.addEventListener("click", () => openTaskDetail(container, vista, +el.dataset.detalle))
  );

  container.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => openFormById(container, vista, +b.dataset.edit))
  );

  container.querySelectorAll("[data-estado]").forEach((s) =>
    s.addEventListener("change", async () => {
      try {
        await withLoading(async () => {
          const r = await tareasService.cambiarEstado(+s.dataset.estado, s.value);
          if (s.value === "Por validar") notify.validacion(r.titulo);
          if (s.value === "Completada") await avisarSiLibero(r.id_habitacion);
          await renderTareas(container, vista); // espera a que la lista se actualice
        });
      } catch (e) { alert(e.message); }
    })
  );

  container.querySelectorAll("[data-aprobar]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        await withLoading(async () => {
          const r = await tareasService.aprobar(+b.dataset.aprobar);
          await avisarSiLibero(r.id_habitacion);
          await renderTareas(container, vista);
        });
      } catch (e) { alert(e.message); }
    })
  );

  container.querySelectorAll("[data-rechazar]").forEach((b) =>
    b.addEventListener("click", () => rechazarModal(container, vista, +b.dataset.rechazar))
  );

  container.querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", () => confirmDelete(container, vista, +b.dataset.del))
  );
}

// Si al completar/aprobar la habitación quedó sin tareas activas, notifica
async function avisarSiLibero(idHab) {
  try {
    const habs = await habitacionesApi.list();
    const h = habs.find((x) => x.id === idHab);
    if (h && h.esta_disponible && !h.en_trabajo) notify.habitacionLibre(h.numero);
  } catch {}
}

async function openFormById(container, vista, id) {
  const tareas = await tareasService.listar();
  openForm(container, vista, tareas.find((t) => t.id === id));
}

// abre el DETALLE de una tarea (solo lectura de datos) con su hilo de comentarios.
// Funciona para cualquier rol que pueda ver la tarea. Permite añadir y editar
// (los propios) comentarios.
async function openTaskDetail(container, vista, id) {
  let tarea;
  try {
    const tareas = await withLoading(() => tareasService.listar());
    tarea = tareas.find((t) => t.id === id);
  } catch (e) { return alert(e.message); }
  if (!tarea) return;

  const personasTxt = tarea.personas.map((p) => `${p.nombre} ${p.apellidos || ""}`.trim()).join(", ") || "—";
  const areaTxt = areas.find((a) => a.id === tarea.id_area)?.nombre || "Sin área";

  openModal(
    `<div class="modal-head">
       <h3>Ticket #${tarea.id} · Hab. ${habNumero(tarea.id_habitacion)}</h3>
       <button class="x" id="mClose">✕</button>
     </div>
     <div class="td-info">
       <div class="td-row"><span class="td-k">Labor</span><span class="td-v">${escHtml(tarea.titulo)}</span></div>
       <div class="td-row"><span class="td-k">Área</span><span class="td-v">${areaTxt}</span></div>
       <div class="td-row"><span class="td-k">Prioridad</span><span class="td-v"><span class="tag ${PRIO_CLS[tarea.prioridad]}">${tarea.prioridad}</span></span></div>
       <div class="td-row"><span class="td-k">Estado</span><span class="td-v"><span class="badge-estado">${tarea.estado}</span></span></div>
       <div class="td-row"><span class="td-k">Asignado a</span><span class="td-v">${personasTxt}</span></div>
       <div class="td-row"><span class="td-k">Tiempo</span><span class="td-v">${tarea.tiempo_ejecucion_str || "—"}</span></div>
       ${tarea.descripcion ? `<div class="td-desc">${escHtml(tarea.descripcion)}</div>` : ""}
     </div>
     <label class="m-lbl">Comentarios</label>
     <div class="coment-list" id="comentList"><div class="c-sub">Cargando…</div></div>
     <div class="coment-form">
       <textarea id="c_nuevo" rows="2" placeholder="Escribe un comentario…"></textarea>
       <button class="coment-btn" id="btnComentar">Enviar</button>
     </div>`,
    "560px"
  );

  document.getElementById("mClose").onclick = closeModal;
  cargarComentarios(tarea.id);
  document.getElementById("btnComentar").onclick = async () => {
    const texto = document.getElementById("c_nuevo").value.trim();
    if (!texto) return;
    try {
      await withLoading(async () => {
        const idPersona = session.user ? session.user.id : null;
        await tareasService.agregarComentario(tarea.id, texto, idPersona);
        document.getElementById("c_nuevo").value = "";
        await cargarComentarios(tarea.id);
      });
    } catch (e) { alert(e.message); }
  };
}

// carga y pinta los comentarios de una tarea (usado por el detalle y el modal de edición).
// Permite editar los comentarios propios (mismo id_persona que el usuario actual).
async function cargarComentarios(idTarea) {
  const cont = document.getElementById("comentList");
  if (!cont) return;
  try {
    const lista = await tareasService.comentarios(idTarea);
    if (!lista.length) {
      cont.innerHTML = `<div class="c-sub">Aún no hay comentarios.</div>`;
      return;
    }
    const miId = session.user ? session.user.id : null;
    cont.innerHTML = lista
      .map((c) => {
        const inicial = (c.autor || "?").trim()[0] || "?";
        const esMio = miId != null && c.id_persona === miId;
        const editable = esMio
          ? `<button class="coment-edit" data-edit-com="${c.id}">editar</button>`
          : "";
        return `<div class="coment-item" data-com="${c.id}">
          <span class="coment-av">${inicial.toUpperCase()}</span>
          <div class="coment-body">
            <div class="coment-head">
              <b>${escHtml(c.autor || "Sistema")}</b>
              ${c.rol ? `<span class="coment-rol">${c.rol}</span>` : ""}
              <span class="coment-fecha">${fmtFechaCorta(c.fecha)}</span>
              ${editable}
            </div>
            <div class="coment-txt">${escHtml(c.comentario)}</div>
            <div class="coment-edit-box">
              <textarea rows="2">${escHtml(c.comentario)}</textarea>
              <button class="coment-edit-save" data-save-com="${c.id}">Guardar</button>
            </div>
          </div>
        </div>`;
      })
      .join("");
    cont.scrollTop = cont.scrollHeight;

    // activar modo edición
    cont.querySelectorAll("[data-edit-com]").forEach((b) =>
      b.addEventListener("click", () => {
        const item = cont.querySelector(`.coment-item[data-com="${b.dataset.editCom}"]`);
        item?.classList.add("editing");
        item?.querySelector("textarea")?.focus();
      })
    );
    // guardar edición
    cont.querySelectorAll("[data-save-com]").forEach((b) =>
      b.addEventListener("click", async () => {
        const item = cont.querySelector(`.coment-item[data-com="${b.dataset.saveCom}"]`);
        const texto = item?.querySelector("textarea")?.value.trim();
        if (!texto) return;
        try {
          await withLoading(async () => {
            const idPersona = session.user ? session.user.id : null;
            await tareasService.editarComentario(idTarea, +b.dataset.saveCom, texto, idPersona);
            await cargarComentarios(idTarea);
          });
        } catch (e) { alert(e.message); }
      })
    );
  } catch (e) {
    cont.innerHTML = `<div class="c-sub">No se pudieron cargar los comentarios.</div>`;
  }
}

// fecha compacta para comentarios (dd/mm hh:mm)
function fmtFechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// escapa texto para mostrarlo como contenido HTML seguro
function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ---------- modal crear / editar ----------
// slots de asignación en memoria para el modal actual (ids de persona por casilla)
let asignSlots = [];
let candidatosCache = []; // candidatos del backend con nivel/carga/sugerido

function openForm(container, vista, tarea = null) {
  const idsAsignados = tarea ? tarea.personas.map((p) => p.id) : [];
  asignSlots = idsAsignados.slice();
  candidatosCache = [];

  const areaBtns = areas
    .map((a) => `<button type="button" class="ac ${tarea && tarea.id_area === a.id ? "on" : ""}" data-area="${a.id}">${a.nombre}</button>`)
    .join("");

  const prioActual = tarea ? tarea.prioridad : "Media";

  openModal(
    `<div class="modal-head">
       <h3>${tarea ? "Editar tarea" : "Crear tarea"}</h3>
       <button class="x" id="mClose">✕</button>
     </div>

     <label class="m-lbl">Título de la labor</label>
     <input id="t_tit" placeholder="Ej: Limpieza profunda, Reparar grifo" value="${tarea ? esc(tarea.titulo) : ""}">

     <label class="m-lbl">Habitación</label>
     <select id="t_hab">${habOptions(tarea ? tarea.id_habitacion : null)}</select>

     <label class="m-lbl">Área de la labor</label>
     <div class="area-pick" id="t_areas">${areaBtns}</div>

     <label class="m-lbl">Prioridad</label>
     <div class="prio-pick" id="t_prio">
       <button type="button" data-v="Baja" class="pp pp-baja ${prioActual === "Baja" ? "on" : ""}">Baja</button>
       <button type="button" data-v="Media" class="pp pp-media ${prioActual === "Media" ? "on" : ""}">Media</button>
       <button type="button" data-v="Alta" class="pp pp-alta ${prioActual === "Alta" ? "on" : ""}">Alta</button>
     </div>

     <div class="form-row">
       <div>
         <label class="m-lbl">Fecha y hora límite</label>
         <input id="t_fecha" type="datetime-local" value="${tarea && tarea.fecha_limite ? tarea.fecha_limite.slice(0, 16) : ""}">
       </div>
       <div>
         <label class="m-lbl">Tiempo esperado (min)</label>
         <input id="t_tiempo" type="number" min="0" placeholder="Ej: 45" value="${tarea && tarea.tiempo_esperado != null ? tarea.tiempo_esperado : ""}">
       </div>
     </div>

     <label class="m-lbl">Descripción</label>
     <textarea id="t_desc" rows="2" placeholder="Detalle de la labor">${tarea ? esc(tarea.descripcion || "") : ""}</textarea>

     <div class="asignacion-box">
       <div class="m-lbl" style="margin-top:0">Asignación de personal</div>

       <label class="mini-lbl">Filtrar por nivel de competencia</label>
       <div class="nivel-filter">
         <select id="t_nivmin">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}">Nivel ${n}</option>`).join("")}</select>
         <span class="nf-sep">a</span>
         <select id="t_nivmax">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === 5 ? "selected" : ""}>Nivel ${n}</option>`).join("")}</select>
       </div>
       <div class="nf-hint" id="t_nivhint"></div>

       <label class="mini-lbl">N° de personas para la tarea</label>
       <input id="t_cant" type="number" min="1" value="${Math.max(1, idsAsignados.length)}">
       <div class="nf-hint" id="t_canthint"></div>

       <label class="mini-lbl">Asignar a (sugerido automáticamente, puedes cambiarlo)</label>
       <div id="t_asignados"><div class="c-sub">Cargando sugerencia…</div></div>
     </div>

     ${tarea ? `
     <div class="coment-box">
       <div class="m-lbl" style="margin-top:0">Comentarios</div>
       <div class="coment-list" id="comentList"><div class="c-sub">Cargando…</div></div>
       <div class="coment-form">
         <textarea id="c_nuevo" rows="2" placeholder="Escribe un comentario…"></textarea>
         <button class="coment-btn" id="btnComentar">Enviar</button>
       </div>
     </div>` : ""}

     <div class="modal-foot">
       <button class="m-cancel" id="mCancel">Cancelar</button>
       <button class="m-save" id="mSave">${tarea ? "Guardar cambios" : "Crear tarea"}</button>
     </div>`,
    "560px"
  );

  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;

  // píldoras de prioridad
  document.querySelectorAll("#t_prio .pp").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll("#t_prio .pp").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      refrescarAsignacion(); // la prioridad afecta el puntaje de la sugerencia
    })
  );

  // píldoras de área (una sola activa; toggle)
  document.querySelectorAll("#t_areas .ac").forEach((b) =>
    b.addEventListener("click", () => {
      const yaActiva = b.classList.contains("on");
      document.querySelectorAll("#t_areas .ac").forEach((x) => x.classList.remove("on"));
      if (!yaActiva) b.classList.add("on");
      refrescarAsignacion();
    })
  );

  // cambios de nivel o cantidad re-piden la sugerencia
  document.getElementById("t_nivmin").addEventListener("change", refrescarAsignacion);
  document.getElementById("t_nivmax").addEventListener("change", refrescarAsignacion);
  document.getElementById("t_cant").addEventListener("input", refrescarAsignacion);

  // Comentarios (solo al editar)
  if (tarea) {
    cargarComentarios(tarea.id);
    document.getElementById("btnComentar").onclick = async () => {
      const texto = document.getElementById("c_nuevo").value.trim();
      if (!texto) return;
      try {
        const idPersona = session.user ? session.user.id : null;
        await tareasService.agregarComentario(tarea.id, texto, idPersona);
        document.getElementById("c_nuevo").value = "";
        cargarComentarios(tarea.id);
      } catch (e) {
        alert(e.message);
      }
    };
  }

  document.getElementById("mSave").onclick = async () => {
    const titulo = document.getElementById("t_tit").value.trim();
    const id_habitacion = +document.getElementById("t_hab").value;
    if (!titulo) return alert("Indica el título de la labor.");
    if (!id_habitacion) return alert("Selecciona una habitación.");

    const cant = Math.max(1, +document.getElementById("t_cant").value || 1);
    // personas únicas de los slots
    const personas = [...new Set(asignSlots.filter((x) => x != null))];
    if (personas.length < cant) {
      return alert("Selecciona una persona distinta en cada casilla (o reduce el número de personas).");
    }

    const fecha = document.getElementById("t_fecha").value;
    const tiempo = document.getElementById("t_tiempo").value;
    const idArea = areaSeleccionada();

    const data = {
      titulo,
      prioridad: prioridadSeleccionada(),
      id_habitacion,
      id_area: idArea,
      descripcion: document.getElementById("t_desc").value.trim(),
      fecha_limite: fecha ? fecha : null,
      tiempo_esperado: tiempo ? +tiempo : null,
      personas,
    };

    try {
      await withLoading(async () => {
        if (tarea) {
          await tareasService.actualizar(tarea.id, data);
        } else {
          await tareasService.crear(data);
        }
        const nombres = personal.filter((p) => personas.includes(p.id)).map((p) => p.nombre);
        closeModal();
        notify.asignacion(nombres);
        await renderTareas(container, vista); // espera a que la lista se actualice
      });
    } catch (e) {
      alert(e.message);
    }
  };

  // primera carga de la sugerencia
  refrescarAsignacion();
}

// lee el área activa en las píldoras (null si ninguna)
function areaSeleccionada() {
  const b = document.querySelector("#t_areas .ac.on");
  return b ? +b.dataset.area : null;
}
function prioridadSeleccionada() {
  const b = document.querySelector("#t_prio .pp.on");
  return b ? b.dataset.v : "Media";
}

// pide candidatos al backend (área + nivel + carga) y pinta los selectores
async function refrescarAsignacion() {
  const cont = document.getElementById("t_asignados");
  if (!cont) return;
  const idArea = areaSeleccionada();
  const prioridad = prioridadSeleccionada();
  let nmin = +document.getElementById("t_nivmin").value;
  let nmax = +document.getElementById("t_nivmax").value;
  if (nmin > nmax) [nmin, nmax] = [nmax, nmin];
  const cant = Math.max(1, +document.getElementById("t_cant").value || 1);

  let candidatos = [];
  try {
    // el backend devuelve TODOS los del área/nivel, ordenados por puntaje (nivel+carga)
    candidatos = await tareasService.sugerir(idArea, prioridad, cant, nmin, nmax);
  } catch (e) {
    cont.innerHTML = `<div class="nf-hint nf-error">No se pudo obtener la sugerencia.</div>`;
    return;
  }
  candidatosCache = candidatos;

  // pista de nivel
  const nivhint = document.getElementById("t_nivhint");
  const rangoTxt = nmin === nmax ? `exclusivamente nivel ${nmin}` : `de nivel ${nmin} a ${nmax}`;
  nivhint.textContent = `${candidatos.length} operario(s) del área cumplen el filtro (${rangoTxt}).`;

  // validación de cantidad
  const canthint = document.getElementById("t_canthint");
  if (cant > candidatos.length) {
    canthint.className = "nf-hint nf-error";
    canthint.textContent = `⚠ No hay suficiente personal: pediste ${cant} pero solo ${candidatos.length} cumplen el filtro.`;
  } else {
    canthint.className = "nf-hint";
    canthint.textContent = "";
  }

  // prellenar slots con los mejores candidatos (los "sugeridos"), conservando
  // selecciones previas que sigan siendo válidas
  const validos = candidatos.map((c) => c.id);
  asignSlots = asignSlots.filter((id) => validos.includes(id));
  const sugeridos = candidatos.filter((c) => c.sugerido).map((c) => c.id);
  for (let i = 0; i < cant; i++) {
    if (asignSlots[i] == null) {
      // primer sugerido o candidato libre que no esté ya en otro slot
      const libre = [...sugeridos, ...validos].find((id) => !asignSlots.includes(id));
      asignSlots[i] = libre != null ? libre : null;
    }
  }
  asignSlots = asignSlots.slice(0, cant);

  pintarSlots(cont, candidatos, cant);
}

// dibuja `cant` selectores excluyentes (cada persona solo puede ir en uno)
function pintarSlots(cont, candidatos, cant) {
  if (candidatos.length === 0) {
    cont.innerHTML = `<div class="empty-note" style="padding:12px">Ningún operario cumple el filtro de área y nivel. Ajusta los filtros.</div>`;
    return;
  }
  const nombre = (c) => `${c.nombre} ${c.apellidos || ""} · Nv.${c.nivel_competencia} · ${c.carga_actual} tarea(s)${c.sugerido ? " ⭐" : ""}`;
  let html = "";
  for (let i = 0; i < cant; i++) {
    const elegidasOtros = asignSlots.filter((_, idx) => idx !== i);
    const opts = candidatos.filter((c) => !elegidasOtros.includes(c.id));
    let sel = asignSlots[i];
    if (sel == null || !opts.some((c) => c.id === sel)) sel = opts.length ? opts[0].id : null;
    asignSlots[i] = sel;
    const optHTML = opts.map((c) => `<option value="${c.id}" ${sel === c.id ? "selected" : ""}>${nombre(c)}</option>`).join("");
    html += `<select class="f-asig" data-i="${i}" ${opts.length === 0 ? "disabled" : ""}>${optHTML || "<option>Sin disponibles</option>"}</select>`;
  }
  cont.innerHTML = html;

  // al cambiar un slot, actualiza y re-pinta para recalcular la exclusión
  cont.querySelectorAll(".f-asig").forEach((s) =>
    s.addEventListener("change", () => {
      asignSlots[+s.dataset.i] = +s.value;
      pintarSlots(cont, candidatosCache, cant);
    })
  );
}

// ---------- rechazar ----------
function rechazarModal(container, vista, id) {
  openModal(
    `<div class="modal-head"><h3>Rechazar tarea</h3><button class="x" id="mClose">✕</button></div>
     <p class="c-sub">La tarea volverá a <b>Pendiente</b> y su prioridad subirá a <b>Alta</b>.</p>
     <label class="m-lbl">Motivo (opcional)</label>
     <textarea id="r_obs" rows="3" placeholder="¿Por qué se rechaza?"></textarea>
     <div class="modal-foot">
       <button class="m-cancel" id="mCancel">Cancelar</button>
       <button class="m-save danger" id="mRech">Rechazar</button>
     </div>`,
    "440px"
  );
  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mRech").onclick = async () => {
    try {
      await withLoading(async () => {
        await tareasService.rechazar(id, document.getElementById("r_obs").value.trim());
        closeModal();
        await renderTareas(container, vista);
      });
    } catch (e) { alert(e.message); }
  };
}

// ---------- eliminar ----------
function confirmDelete(container, vista, id) {
  openModal(
    `<div class="modal-head"><h3>Eliminar tarea</h3><button class="x" id="mClose">✕</button></div>
     <p class="c-sub">¿Eliminar la tarea <b>#${id}</b>? Esta acción no se puede deshacer.</p>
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
        await tareasService.eliminar(id);
        closeModal();
        await renderTareas(container, vista);
      });
    } catch (e) { alert(e.message); }
  };
}


/* ============================================================
   VISTA DE VALIDACIÓN RÁPIDA (pestaña "Validar tareas")
   Solo tareas "Por validar". Filtros por prioridad, persona y área.
   Solo Aprobar / Rechazar. Sin crear, editar ni eliminar.
   ============================================================ */
let filtroVal = { prioridad: "", persona: "", area: "" };

export async function renderValidar(container) {
  const [tareas, pers, ars] = await Promise.all([
    tareasService.listar(),
    personalApi.list(),
    areasApi.list(),
  ]);
  personal = pers;
  areas = ars;

  // solo las que están esperando validación
  let lista = tareas.filter((t) => t.estado === "Por validar");

  // filtros excluyentes (rápidos)
  if (filtroVal.prioridad) lista = lista.filter((t) => t.prioridad === filtroVal.prioridad);
  if (filtroVal.persona) lista = lista.filter((t) => t.personas.some((p) => p.id === filtroVal.persona));
  if (filtroVal.area) lista = lista.filter((t) => t.id_area === filtroVal.area);

  const activo = filtroVal.prioridad || filtroVal.persona || filtroVal.area;

  const cards = lista
    .map((t) => {
      const personasTxt = t.personas.map((p) => `${p.nombre} ${p.apellidos || ""}`.trim()).join(", ") || "—";
      const areaTxt = areas.find((a) => a.id === t.id_area)?.nombre || "Sin área";
      return `<div class="val-card">
        <div class="val-main">
          <div class="val-top">
            <span class="val-id">#${t.id}</span>
            <span class="tag ${PRIO_CLS[t.prioridad]}">${t.prioridad}</span>
            <span class="val-area">${areaTxt}</span>
          </div>
          <div class="val-title">${t.titulo}</div>
          <div class="val-meta">Hab. ${habNumero(t.id_habitacion)} · 👤 ${personasTxt} · ⏱ ${t.tiempo_ejecucion_str || "—"}</div>
          ${t.descripcion ? `<div class="val-desc">${t.descripcion}</div>` : ""}
        </div>
        <div class="val-actions">
          <button class="ok-btn big" data-aprobar="${t.id}">✓ Aceptar</button>
          <button class="no-btn big" data-rechazar="${t.id}">✕ Rechazar</button>
        </div>
      </div>`;
    })
    .join("");

  const cuerpo = lista.length
    ? `<div class="val-list">${cards}</div>`
    : `<div class="empty-note">No hay tareas por validar${activo ? " con estos criterios" : ""}.</div>`;

  container.innerHTML = `<div class="card">
    <h3>Validar tareas</h3>
    <div class="c-sub">Revisa y decide: aceptar da la tarea por completada; rechazar la devuelve a Pendiente con prioridad Alta.</div>
    <div class="filterbar">
      <select id="vPrio" class="filter-select">
        <option value="">Todas las prioridades</option>
        ${PRIORIDADES.map((p) => `<option ${filtroVal.prioridad === p ? "selected" : ""}>${p}</option>`).join("")}
      </select>
      <select id="vPersona" class="filter-select">
        <option value="">Todo el personal</option>
        ${personal.map((p) => `<option value="${p.id}" ${filtroVal.persona === p.id ? "selected" : ""}>${p.nombre} ${p.apellidos || ""}</option>`).join("")}
      </select>
      <select id="vArea" class="filter-select">
        <option value="">Todas las áreas</option>
        ${areas.map((a) => `<option value="${a.id}" ${filtroVal.area === a.id ? "selected" : ""}>${a.nombre}</option>`).join("")}
      </select>
      ${activo ? `<button class="filter-clear" id="vClear">✕ Limpiar</button>` : ""}
    </div>
    ${cuerpo}
  </div>`;

  wireValidar(container);
}

function wireValidar(container) {
  const rerender = () => renderValidar(container);

  container.querySelector("#vPrio")?.addEventListener("change", (e) => { filtroVal.prioridad = e.target.value; rerender(); });
  container.querySelector("#vPersona")?.addEventListener("change", (e) => { filtroVal.persona = e.target.value ? +e.target.value : ""; rerender(); });
  container.querySelector("#vArea")?.addEventListener("change", (e) => { filtroVal.area = e.target.value ? +e.target.value : ""; rerender(); });
  container.querySelector("#vClear")?.addEventListener("click", () => {
    filtroVal = { prioridad: "", persona: "", area: "" };
    rerender();
  });

  container.querySelectorAll("[data-aprobar]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        await withLoading(async () => {
          const r = await tareasService.aprobar(+b.dataset.aprobar);
          await avisarSiLibero(r.id_habitacion);
          await renderValidar(container);
        });
      } catch (e) { alert(e.message); }
    })
  );

  container.querySelectorAll("[data-rechazar]").forEach((b) =>
    b.addEventListener("click", () => rechazarModalVal(container, +b.dataset.rechazar))
  );
}

// modal de rechazo específico de la vista de validación (re-renderiza validar)
function rechazarModalVal(container, id) {
  openModal(
    `<div class="modal-head"><h3>Rechazar tarea</h3><button class="x" id="mClose">✕</button></div>
     <p class="c-sub">La tarea volverá a <b>Pendiente</b> y su prioridad subirá a <b>Alta</b>.</p>
     <label class="m-lbl">Motivo (opcional)</label>
     <textarea id="rv_obs" rows="3" placeholder="¿Por qué se rechaza?"></textarea>
     <div class="modal-foot">
       <button class="m-cancel" id="mCancel">Cancelar</button>
       <button class="m-save danger" id="mRech">Rechazar</button>
     </div>`,
    "440px"
  );
  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mRech").onclick = async () => {
    try {
      await withLoading(async () => {
        await tareasService.rechazar(id, document.getElementById("rv_obs").value.trim());
        closeModal();
        await renderValidar(container);
      });
    } catch (e) { alert(e.message); }
  };
}
