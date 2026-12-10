/**
 * Cliente REST genérico para un recurso CRUD.
 * Espejo en el front del BaseController del backend: list/get/create/update/remove.
 * Los clientes concretos heredan de esta clase y añaden llamadas extra.
 */
import { http } from "../core/http.js";

export class ResourceClient {
  /** @param {string} resource  ej. "habitaciones" */
  constructor(resource) {
    this.base = `/${resource}`;
  }
  list(params = "") {
    return http.get(`${this.base}${params}`);
  }
  get(id) {
    return http.get(`${this.base}/${id}`);
  }
  create(payload) {
    return http.post(this.base, payload);
  }
  update(id, payload) {
    return http.put(`${this.base}/${id}`, payload);
  }
  remove(id) {
    return http.del(`${this.base}/${id}`);
  }
}
