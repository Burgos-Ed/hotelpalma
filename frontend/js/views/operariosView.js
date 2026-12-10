/**
 * Vista de Operarios (capa views) — solo admin, conectada a la API REST.
 * Crear (devuelve credenciales generadas), editar, eliminar y ver resumen.
 */
import { session } from "../services/sessionService.js";
import { personalService } from "../services/domainServices.js";
import { areasApi } from "../api/clients.js";
import { openModal, closeModal } from "./modal.js";

let areas = [];

export async function renderOperarios(container) {
  if (!session.isAdmin()) {
    container.innerHTML = `<div class="card"><div class="empty-note">Solo el administrador puede acceder.</div></div>`;
    return;
  }
  const [personal, areasResp] = await Promise.all([personalService.listar(), areasApi.list()]);
  areas = areasResp;
  const areaName = (id) => areas.find((a) => a.id === id)?.nombre || "—";

  const rows = personal
    .map((p) => {
      const ini = (p.nombre[0] || "") + (p.apellidos?.[0] || "");
      return `<tr>
        <td data-detail="${p.id}" class="t-click"><div style="display:flex;align-items:center;gap:9px">
          <span class="op-av">${ini}</span><b>${p.nombre} ${p.apellidos}</b></div></td>
        <td>${areaName(p.id_area)}</td>
        <td>${p.correo}</td>
        <td><div class="nivel-bar"><i style="width:${(p.nivel_competencia / 5) * 100}%"></i></div> ${p.nivel_competencia}/5</td>
        <td>
          <button class="edit-btn" data-edit="${p.id}">✎ Editar</button>
          <button class="del-btn" data-del="${p.id}">🗑 Eliminar</button>
        </td></tr>`;
    })
    .join("");

  container.innerHTML = `<div class="card mb">
    <h3>Personal operativo <button class="create-btn" id="newOp">＋ Crear operario</button></h3>
    <div class="c-sub">Registra, edita o elimina operarios. Toca un nombre para ver su resumen.</div>
    <table><thead><tr><th>Nombre</th><th>Área</th><th>Correo</th><th>Competencia</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;

  wire(container, personal);
}

function areaOptions(sel) {
  return areas.map((a) => `<option value="${a.id}" ${sel === a.id ? "selected" : ""}>${a.nombre}</option>`).join("");
}

function wire(container, personal) {
  container.querySelector("#newOp")?.addEventListener("click", () => openForm(container));
  container.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => openForm(container, personal.find((p) => p.id === +b.dataset.edit)))
  );
  container.querySelectorAll("[data-del]").forEach((b) =>
    b.addEventListener("click", () => confirmDelete(container, personal.find((p) => p.id === +b.dataset.del)))
  );
  container.querySelectorAll("[data-detail]").forEach((td) =>
    td.addEventListener("click", () => openDetail(personal.find((p) => p.id === +td.dataset.detail)))
  );
}

function openForm(container, p = null) {
  const nivelOpts = [1, 2, 3, 4, 5]
    .map((n) => `<option value="${n}" ${p && p.nivel_competencia === n ? "selected" : ""}>Nivel ${n} / 5</option>`)
    .join("");
  openModal(`
    <div class="modal-head"><h3>${p ? "Editar operario" : "Crear operario"}</h3><button class="x" id="mClose">✕</button></div>
    <label class="m-lbl">Documento (CC)</label><input id="o_doc" placeholder="Número de identificación" value="${p?.documento || ""}">
    <label class="m-lbl">Nombre</label><input id="o_nom" value="${p?.nombre || ""}">
    <label class="m-lbl">Apellidos</label><input id="o_ape" value="${p?.apellidos || ""}">
    <label class="m-lbl">Área</label><select id="o_area">${areaOptions(p?.id_area)}</select>
    <label class="m-lbl">Nivel de competencia</label><select id="o_nivel">${nivelOpts}</select>
    <label class="m-lbl">Rol</label><select id="o_rol">
      ${["operativo", "supervisor", "admin"].map((r) => `<option ${p?.rol === r ? "selected" : ""}>${r}</option>`).join("")}
    </select>
    ${p ? `<label class="m-lbl">Correo</label><input id="o_correo" value="${p.correo}">` : `<div class="info-box" style="margin-top:14px">El correo y la contraseña se generan automáticamente.</div>`}
    <div class="modal-foot">
      <button class="m-cancel" id="mCancel">Cancelar</button>
      <button class="m-save" id="mSave">${p ? "Guardar" : "Registrar"}</button>
    </div>`);

  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mSave").onclick = async () => {
    const documento = document.getElementById("o_doc").value.trim();
    const nombre = document.getElementById("o_nom").value.trim();
    const apellidos = document.getElementById("o_ape").value.trim();
    const id_area = +document.getElementById("o_area").value;

    // validación de campos obligatorios: junta TODOS los que falten
    const faltan = [];
    if (!documento) faltan.push("Documento (CC)");
    if (!nombre) faltan.push("Nombre");
    if (!apellidos) faltan.push("Apellidos");
    if (!id_area) faltan.push("Área");
    if (faltan.length) {
      alert("Faltan campos obligatorios:\n• " + faltan.join("\n• "));
      return;
    }

    const data = {
      documento,
      nombre,
      apellidos,
      id_area,
      nivel_competencia: +document.getElementById("o_nivel").value,
      rol: document.getElementById("o_rol").value,
    };
    try {
      if (p) {
        data.correo = document.getElementById("o_correo").value.trim();
        await personalService.actualizar(p.id, data);
        closeModal();
        renderOperarios(container);
      } else {
        const creado = await personalService.crear(data);
        showCredenciales(container, creado);
      }
    } catch (e) {
      alert(e.message);
    }
  };
}

function showCredenciales(container, creado) {
  openModal(`
    <div class="modal-head"><h3>Operario registrado ✓</h3><button class="x" id="mClose">✕</button></div>
    <p class="c-sub">Credenciales generadas para <b>${creado.nombre} ${creado.apellidos}</b>. Compártelas de forma segura.</p>
    <div class="cred-box">
      <div class="cred-row"><span>Correo</span><b>${creado.correo}</b></div>
      <div class="cred-row"><span>Contraseña</span><b>${creado.contrasena_generada}</b></div>
    </div>
    <div class="modal-foot"><button class="m-save" id="mOk" style="flex:1">Entendido</button></div>`);
  const done = () => {
    closeModal();
    renderOperarios(container);
  };
  document.getElementById("mClose").onclick = done;
  document.getElementById("mOk").onclick = done;
}

function confirmDelete(container, p) {
  openModal(`
    <div class="modal-head"><h3>Eliminar operario</h3><button class="x" id="mClose">✕</button></div>
    <p class="c-sub">¿Eliminar a <b>${p.nombre} ${p.apellidos}</b>? Esta acción no se puede deshacer.</p>
    <div class="modal-foot">
      <button class="m-cancel" id="mCancel">Cancelar</button>
      <button class="m-save" id="mDel" style="background:linear-gradient(150deg,#ef6e7d,#c84a59);color:#fff;flex:1">Sí, eliminar</button>
    </div>`);
  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
  document.getElementById("mDel").onclick = async () => {
    try {
      await personalService.eliminar(p.id);
      closeModal();
      renderOperarios(container);
    } catch (e) {
      alert(e.message);
    }
  };
}

function openDetail(p) {
  const areaName = areas.find((a) => a.id === p.id_area)?.nombre || "—";
  openModal(`
    <div class="modal-head"><h3>Resumen del operario</h3><button class="x" id="mClose">✕</button></div>
    <div class="op-hero">
      <span class="op-av-lg">${(p.nombre[0] || "") + (p.apellidos?.[0] || "")}</span>
      <div><div class="op-hero-name">${p.nombre} ${p.apellidos}</div><div class="op-hero-sub">${p.rol} · ${areaName}</div></div>
    </div>
    <div class="td-info" style="margin-top:14px">
      <div class="td-row"><span class="td-k">ID interno</span><span class="td-v">#${p.id}</span></div>
      <div class="td-row"><span class="td-k">Documento</span><span class="td-v">${p.documento || "—"}</span></div>
      <div class="td-row"><span class="td-k">Correo</span><span class="td-v">${p.correo}</span></div>
      <div class="td-row"><span class="td-k">Nivel</span><span class="td-v">${p.nivel_competencia}/5</span></div>
      <div class="td-row"><span class="td-k">Fecha valoración</span><span class="td-v">${p.fecha_valoracion || "—"}</span></div>
      <div class="td-row"><span class="td-k">Rol</span><span class="td-v">${p.rol}</span></div>
    </div>
    <div class="modal-foot"><button class="m-cancel" id="mCancel">Cerrar</button></div>`);
  document.getElementById("mClose").onclick = closeModal;
  document.getElementById("mCancel").onclick = closeModal;
}
