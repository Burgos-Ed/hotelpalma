/**
 * Clientes API concretos.
 * Tarea extiende con: estado, sugerencia de asignación, aprobar/rechazar y comentarios.
 */
import { http } from "../core/http.js";
import { ResourceClient } from "./resourceClient.js";

// --- Recursos CRUD simples ---
export const areasApi = new ResourceClient("areas");
export const cargosApi = new ResourceClient("cargos");
export const estadosApi = new ResourceClient("estados");
export const habitacionesApi = new ResourceClient("habitaciones");

// --- Tareas ---
class TareasClient extends ResourceClient {
  constructor() {
    super("tareas");
  }
  cambiarEstado(id, estado) {
    return http.patch(`${this.base}/${id}/estado`, { estado });
  }
  // sugerencia automática de asignación
  sugerir(idArea, prioridad, cantidad, nivelMin = 1, nivelMax = 5) {
    return http.post(`${this.base}/sugerencia`, {
      id_area: idArea,
      prioridad,
      cantidad,
      nivel_min: nivelMin,
      nivel_max: nivelMax,
    });
  }
  aprobar(id) {
    return http.post(`${this.base}/${id}/aprobar`, {});
  }
  rechazar(id, observaciones = "") {
    return http.post(`${this.base}/${id}/rechazar`, { observaciones });
  }
  comentarios(id) {
    return http.get(`${this.base}/${id}/comentarios`);
  }
  agregarComentario(id, comentario, idPersona) {
    return http.post(`${this.base}/${id}/comentarios`, {
      comentario,
      id_persona: idPersona,
    });
  }
  editarComentario(id, comId, comentario, idPersona) {
    return http.put(`${this.base}/${id}/comentarios/${comId}`, {
      comentario,
      id_persona: idPersona,
    });
  }
}
export const tareasApi = new TareasClient();

// --- Personal/Operarios (CRUD; create devuelve credenciales) ---
export const personalApi = new ResourceClient("personal");

// --- Auth ---
export const authApi = {
  login: (correo, contrasena) => http.post("/auth/login", { correo, contrasena }),
};
