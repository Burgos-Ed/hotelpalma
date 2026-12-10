/**
 * Helper de modal compartido (capa views).
 * openModal(html) inserta un modal; closeModal() elimina cualquier modal abierto.
 * Cierra todos los modales para evitar apilamiento (bug del prototipo ya resuelto).
 */
export function openModal(innerHTML, maxWidth = "440px") {
  closeModal();
  const back = document.createElement("div");
  back.id = "modalBack";
  back.className = "modal-back";
  back.innerHTML = `<div class="modal" style="max-width:${maxWidth}" onclick="event.stopPropagation()">${innerHTML}</div>`;
  back.addEventListener("click", closeModal);
  document.body.appendChild(back);
  return back;
}

export function closeModal() {
  document.querySelectorAll("#modalBack").forEach((el) => el.remove());
}
