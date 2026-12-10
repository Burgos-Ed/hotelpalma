/**
 * Servicios de dominio del front (capa services).
 * Envuelven los clientes API y agregan lógica de presentación (filtros, etc.).
 */
import { habitacionesApi, personalApi, tareasApi } from "../api/clients.js";

export const habitacionesService = {
  listar: () => habitacionesApi.list(),
  crear: (data) => habitacionesApi.create(data),
  actualizar: (id, data) => habitacionesApi.update(id, data),
  eliminar: (id) => habitacionesApi.remove(id),
};

export const tareasService = {
  listar: () => tareasApi.list(),
  crear: (data) => tareasApi.create(data),
  actualizar: (id, data) => tareasApi.update(id, data),
  eliminar: (id) => tareasApi.remove(id),
  cambiarEstado: (id, estado) => tareasApi.cambiarEstado(id, estado),
  sugerir: (idArea, prioridad, cantidad, nivelMin, nivelMax) => tareasApi.sugerir(idArea, prioridad, cantidad, nivelMin, nivelMax),
  aprobar: (id) => tareasApi.aprobar(id),
  rechazar: (id, obs) => tareasApi.rechazar(id, obs),
  comentarios: (id) => tareasApi.comentarios(id),
  agregarComentario: (id, texto, idPersona) => tareasApi.agregarComentario(id, texto, idPersona),
  editarComentario: (id, comId, texto, idPersona) => tareasApi.editarComentario(id, comId, texto, idPersona),

  /**
   * Filtro EXCLUYENTE: descarta lo que no cumple TODOS los criterios activos.
   * criterios: { prioridad, estado, persona (id), desde (YYYY-MM-DD), hasta (YYYY-MM-DD) }
   */
  filtrar(lista, f) {
    return lista.filter((t) => {
      if (f.prioridad && t.prioridad !== f.prioridad) return false;
      if (f.estado && t.estado !== f.estado) return false;
      if (f.persona && !t.personas.some((p) => p.id === f.persona)) return false;
      if (f.desde || f.hasta) {
        // usamos la fecha de creación (o límite si existe) como referencia
        const ref = t.fecha_creacion ? t.fecha_creacion.slice(0, 10) : null;
        if (!ref) return false;
        if (f.desde && ref < f.desde) return false;
        if (f.hasta && ref > f.hasta) return false;
      }
      return true;
    });
  },
};

export const personalService = {
  listar: () => personalApi.list(),
  crear: (data) => personalApi.create(data), // devuelve contrasena_generada
  actualizar: (id, data) => personalApi.update(id, data),
  eliminar: (id) => personalApi.remove(id),
};
