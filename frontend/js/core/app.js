/**
 * Arranque de la aplicación (capa core/bootstrap).
 *
 * Conecta el login real contra la API y, tras autenticar, entrega el control
 * a la capa de vistas. Aquí se ve el flujo end-to-end con el backend.
 *
 * Las vistas (dashboard, tareas, habitaciones, operarios, calendario) se montan
 * en js/views/ y consumen los servicios de js/services/. Este archivo solo
 * orquesta sesión + navegación inicial.
 */
import { ApiError } from "./http.js";
import { session } from "../services/sessionService.js";
import { mountApp } from "../views/appView.js";

const $ = (id) => document.getElementById(id);

async function doLogin() {
  const correo = $("email").value.trim();
  const pass = $("pass").value;
  const err = $("loginErr");
  err.textContent = "";
  if (!correo || !pass) {
    mostrarError("Ingresa correo y contraseña.");
    return;
  }
  // estado "cargando" en el botón
  const btn = $("loginBtn");
  const textoOrig = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Ingresando…";
  try {
    const user = await session.login(correo, pass);
    $("login").style.display = "none";
    $("app").style.display = "block";
    mountApp(user);
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : "No se pudo conectar con el servidor.";
    mostrarError(msg);
    // limpiar la contraseña y volver a enfocarla
    $("pass").value = "";
    $("pass").focus();
  } finally {
    btn.disabled = false;
    btn.textContent = textoOrig;
  }
}

// muestra el error con una breve sacudida para que se note
function mostrarError(msg) {
  const err = $("loginErr");
  err.textContent = msg;
  const card = document.querySelector(".login-card");
  if (card) {
    card.classList.remove("shake");
    void card.offsetWidth; // fuerza reinicio de la animación
    card.classList.add("shake");
  }
}

export function initAuthUI() {
  $("loginBtn").addEventListener("click", doLogin);
  $("pass").addEventListener("keydown", (e) => {
    if (e.key === "Enter") doLogin();
  });
  // botones de demo
  document.querySelectorAll("[data-demo]").forEach((b) =>
    b.addEventListener("click", () => {
      const map = {
        admin: "gerente@hotelpalma.co",
        super: "supervisor@hotelpalma.co",
        oper: "camila.rojas@hotelpalma.co",
      };
      $("email").value = map[b.dataset.demo] || "";
      $("pass").value = "";
    })
  );
}

document.addEventListener("DOMContentLoaded", initAuthUI);
