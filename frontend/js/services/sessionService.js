/**
 * Servicio de autenticación y sesión (capa services del front).
 * Gestiona login/logout, usuario actual y permisos por rol.
 */
import { authApi } from "../api/clients.js";
import { setToken } from "../core/http.js";

let currentUser = null;

export const session = {
  async login(correo, contrasena) {
    const resp = await authApi.login(correo, contrasena);
    setToken(resp.access_token);
    currentUser = resp.usuario;
    return currentUser;
  },
  logout() {
    setToken(null);
    currentUser = null;
  },
  get user() {
    return currentUser;
  },
  // --- permisos (espejo de la lógica del backend/roles) ---
  isAdmin() {
    return currentUser?.rol === "admin";
  },
  canManage() {
    return currentUser && (currentUser.rol === "admin" || currentUser.rol === "supervisor");
  },
  isOperativo() {
    return currentUser?.rol === "operativo";
  },
};
