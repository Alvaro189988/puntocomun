import { estado, formatearFecha, estaUnido, esCreador, obtenerFotoPorNombre, LISTA_INTERESES } from "./estado.js";
import { renderAvatarHtml } from "./perfil.js";

function obtenerCupoMax(plan) {
  return plan.cupo_max ?? plan.cupoMax ?? 8;
}

function esPorDefinir(plan) {
  return Boolean(plan.por_definir ?? plan.porDefinir);
}

function obtenerOrganizador(plan) {
  return plan.creador_nombre || plan.creador || "Por asignar";
}

function puntajeOrdenPlan(plan) {
  const estaAbiertoSinConfig = esPorDefinir(plan) && plan.miembros.length === 0;
  const coincideGusto = estado.usuario?.gustos?.includes(plan.interes);

  if (estaAbiertoSinConfig && coincideGusto) return 0;
  if (estaAbiertoSinConfig) return 1;
  if (coincideGusto) return 2;
  return 3;
}

export function crearTarjetaPlan(plan, handlers) {
  const unido = estaUnido(plan);
  const creador = esCreador(plan);
  const cupoMax = obtenerCupoMax(plan);
  const lleno = !unido && plan.miembros.length >= cupoMax;
  const coincideGusto = estado.usuario?.gustos?.includes(plan.interes);
  const estaAbiertoSinConfig = esPorDefinir(plan) && plan.miembros.length === 0;

  const organizadorNombre = obtenerOrganizador(plan);
  const fotoOrg = obtenerFotoPorNombre(organizadorNombre);

  const avataresMiembros = (plan.miembros || [])
    .map((m) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px;margin-top:4px;">${renderAvatarHtml(m, obtenerFotoPorNombre(m), 22)}<span>${m}</span></span>`)
    .join("");

  const badgeEstado = estaAbiertoSinConfig
    ? `<span class="pill-estado-abierto">Abierto · ${plan.miembros.length}/${cupoMax}</span>`
    : `<span class="pill-estado-activo">Por concretar</span>`;

  const ubicacionTexto =
    plan.departamento && plan.departamento !== "Por definir"
      ? `${plan.lugar} (${plan.zona ? `${plan.zona}, ` : ""}${plan.departamento})`
      : plan.lugar;

  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <div class="card-top">
      <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
        <span class="pill-cat">${plan.interes}</span>
        ${badgeEstado}
        ${coincideGusto ? `<span class="pill-match">Afín a tus gustos</span>` : ""}
      </div>
      <span class="fecha-texto">${formatearFecha(plan.fecha, plan.hora)}</span>
    </div>
    <h3>${plan.titulo}</h3>
    <p>${plan.descripcion}</p>
    <div class="meta-grid">
      <div><strong>Lugar / Zona:</strong> ${ubicacionTexto}</div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        ${renderAvatarHtml(organizadorNombre, fotoOrg, 24)}
        <span><strong>Organiza:</strong> ${organizadorNombre} · <strong>Cupo:</strong> ${plan.miembros.length}/${cupoMax} personas</span>
      </div>
      ${plan.miembros.length > 0 ? `<div style="grid-column:1 / -1;display:flex;flex-wrap:wrap;align-items:center;">${avataresMiembros}</div>` : ""}
    </div>
    <div class="card-footer">
      <span class="cupos-info">${lleno ? "Grupo lleno" : `${cupoMax - plan.miembros.length} cupos disponibles`}</span>
      <div class="acciones-card">
        ${unido ? `<button type="button" class="btn btn-chat" data-accion="chat" data-id="${plan.id}">Chat grupal</button>` : ""}
        ${creador
          ? `<button type="button" class="btn btn-secondary" data-accion="editar" data-id="${plan.id}">Editar</button>
             <button type="button" class="btn btn-danger" data-accion="eliminar" data-id="${plan.id}">Concretado</button>`
          : `<button type="button" class="btn ${unido ? "btn-joined" : "btn-primary"}" ${lleno ? "disabled" : ""} data-accion="unirse" data-id="${plan.id}">
              ${unido ? "✓ Unido" : lleno ? "Lleno" : "Unirme al grupo"}
            </button>`
        }
      </div>
    </div>
  `;

  const btnChat = card.querySelector('[data-accion="chat"]');
  if (btnChat) btnChat.addEventListener("click", () => handlers.onAbrirChat(plan.id));

  const btnEditar = card.querySelector('[data-accion="editar"]');
  if (btnEditar) btnEditar.addEventListener("click", () => handlers.onEditar(plan.id));

  const btnEliminar = card.querySelector('[data-accion="eliminar"]');
  if (btnEliminar) btnEliminar.addEventListener("click", () => handlers.onEliminar(plan.id));

  const btnUnirse = card.querySelector('[data-accion="unirse"]');
  if (btnUnirse) btnUnirse.addEventListener("click", () => handlers.onToggleUnirse(plan.id));

  return card;
}

export function renderFiltros(handlers) {
  const cont = document.getElementById("filtrosExplorar");
  if (!cont) return;
  const opciones = ["Todos", "Para ti", ...LISTA_INTERESES];
  cont.innerHTML = "";

  opciones.forEach((op) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${estado.filtroActivo === op ? "activa" : ""}`;
    btn.textContent = op === "Para ti" ? "★ Para ti" : op;
    btn.addEventListener("click", () => {
      estado.filtroActivo = op;
      renderFiltros(handlers);
      renderExplorar(handlers);
    });
    cont.appendChild(btn);
  });
}

export function renderExplorar(handlers) {
  const lista = document.getElementById("listaExplorar");
  if (!lista || !estado.usuario) return;

  const q = estado.textoBusqueda.toLowerCase();
  const filtrados = estado.planes
    .filter((p) => {
      const coincideTexto =
        !q ||
        p.titulo.toLowerCase().includes(q) ||
        p.descripcion.toLowerCase().includes(q) ||
        p.lugar.toLowerCase().includes(q) ||
        (p.departamento || "").toLowerCase().includes(q) ||
        (p.zona || "").toLowerCase().includes(q) ||
        p.interes.toLowerCase().includes(q);

      if (!coincideTexto) return false;
      if (estado.filtroActivo === "Todos") return true;
      if (estado.filtroActivo === "Para ti") return estado.usuario.gustos.includes(p.interes);
      return p.interes === estado.filtroActivo;
    })
    .sort((a, b) => puntajeOrdenPlan(a) - puntajeOrdenPlan(b));

  lista.innerHTML = "";
  if (filtrados.length === 0) {
    lista.innerHTML = `<div class="card"><p style="margin:0;">Aún no hay planes publicados aquí. Sé el primero en armar un grupo en ${estado.usuario.ciudad} con el botón <strong>+ Crear plan</strong>.</p></div>`;
    return;
  }

  filtrados.forEach((p) => lista.appendChild(crearTarjetaPlan(p, handlers)));
}
