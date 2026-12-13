import { supabase } from "./supabaseClient.js";
import { estado, estaUnido, formatearFecha, obtenerFotoPorNombre, LISTA_INTERESES } from "./estado.js";
import { crearTarjetaPlan } from "./explorar.js";
import { renderAvatarHtml } from "./perfil.js";

let mensajesRapidosConectados = false;

function conectarMensajesRapidos() {
  if (mensajesRapidosConectados) return;
  mensajesRapidosConectados = true;

  document.querySelectorAll("#chatMensajesRapidos .chip-rapido").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!estado.usuario || !estado.planChatId) return;
      const texto = btn.dataset.msg;
      if (!texto) return;

      let planActualizado = null;
      estado.planes = estado.planes.map((p) => {
        if (p.id !== estado.planChatId) return p;
        planActualizado = {
          ...p,
          mensajes: [...p.mensajes, { autor: estado.usuario.nombre, texto, propio: true }]
        };
        return planActualizado;
      });

      if (planActualizado) {
        await supabase.from("plans").upsert({
          ...planActualizado,
          id: String(planActualizado.id),
          cupo_max: planActualizado.cupo_max ?? planActualizado.cupoMax ?? 8,
          creador_nombre: planActualizado.creador_nombre ?? planActualizado.creador ?? "",
          por_definir: Boolean(planActualizado.por_definir ?? planActualizado.porDefinir),
          es_fijo: Boolean(planActualizado.es_fijo ?? planActualizado.esFijo)
        });
      }

      abrirChat(estado.planChatId);
    });
  });
}

export function prepararSelectIntereses() {
  const selectInteres = document.getElementById("planInteres");
  if (selectInteres) {
    selectInteres.innerHTML = LISTA_INTERESES.map((i) => `<option value="${i}">${i}</option>`).join("");
  }

  const fechaInput = document.getElementById("planFecha");
  const horaInput = document.getElementById("planHora");
  if (fechaInput && !fechaInput.value) {
    fechaInput.value = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  }
  if (horaInput && !horaInput.value) {
    horaInput.value = "17:00";
  }
}

export function renderMisPlanes(handlers) {
  const lista = document.getElementById("listaMisPlanes");
  if (!lista || !estado.usuario) return;

  const mios = estado.planes.filter((p) => estaUnido(p));
  lista.innerHTML = "";

  if (mios.length === 0) {
    lista.innerHTML = `<div class="card"><p style="margin:0;">Aún no participas en ningún grupo. Crea un plan o únete a uno desde <strong>Explorar</strong>.</p></div>`;
    return;
  }

  mios.forEach((p) => lista.appendChild(crearTarjetaPlan(p, handlers)));
}

export function abrirChat(id) {
  if (!estado.usuario) return;
  conectarMensajesRapidos();

  estado.planChatId = id;
  const plan = estado.planes.find((p) => p.id === id);
  if (!plan) return;

  const cupoMax = plan.cupo_max ?? plan.cupoMax ?? 8;
  const ubicacion =
    plan.departamento && plan.departamento !== "Por definir"
      ? `${plan.lugar} · ${plan.zona ? `${plan.zona}, ` : ""}${plan.departamento}`
      : plan.lugar;

  const miembrosConAvatar = plan.miembros
    .map((m) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px;margin-top:3px;">${renderAvatarHtml(m, obtenerFotoPorNombre(m), 20)}<span>${m}</span></span>`)
    .join("");

  document.getElementById("chatTitulo").textContent = plan.titulo;
  document.getElementById("chatResumenEncuentro").innerHTML =
    `<strong>Encuentro:</strong> ${ubicacion}<br><strong>Fecha y hora:</strong> ${formatearFecha(plan.fecha, plan.hora)}`;
  document.getElementById("chatMiembros").innerHTML =
    `<strong>Integrantes (${plan.miembros.length}/${cupoMax}):</strong> <span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;">${miembrosConAvatar}</span>`;

  const box = document.getElementById("chatMensajes");
  box.innerHTML = "";
  plan.mensajes.forEach((m) => {
    const div = document.createElement("div");
    const esMio = m.autor === estado.usuario.nombre || m.propio;
    const fotoAutor = obtenerFotoPorNombre(m.autor);
    div.className = `msg ${esMio ? "propio" : ""}`;
    div.innerHTML = `<div class="msg-autor" style="display:flex;align-items:center;gap:5px;">${renderAvatarHtml(m.autor, fotoAutor, 18)}<span>${m.autor}</span></div><div>${m.texto}</div>`;
    box.appendChild(div);
  });

  box.scrollTop = box.scrollHeight;
  document.getElementById("modalChatBackdrop").classList.add("abierto");
}
