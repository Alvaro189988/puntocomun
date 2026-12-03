import { supabase } from "./supabaseClient.js";
import {
  estado,
  cargarPerfilActual,
  cargarPlanesDesdeSupabase,
  iniciarSesionSupabase,
  registrarUsuarioSupabase,
  cerrarSesionSupabase,
  estaUnido
} from "./estado.js";
import { renderFiltros, renderExplorar } from "./explorar.js";
import { prepararSelectIntereses, renderMisPlanes, abrirChat } from "./mis-planes.js";
import { renderPerfil, comprimirImagenArchivo, subirFotoPerfil, pintarAvatar } from "./perfil.js";

let gustosTemp = ["Música", "Gaming", "Deportes"];
let planPendienteConfigId = null;
let modoModalPlan = "configurar"; // "configurar" (primer integrante) | "editar" (organizador)
let fotoPresentacionTemp = "";

const PLANTILLAS_PLANES_FIJOS = {
  "plan-cine-peru": {
    id: "plan-cine-peru",
    es_fijo: true,
    titulo: "Salida al cine",
    interes: "Cine y series",
    departamento: "Por definir",
    zona: "Por definir",
    lugar: "Por definir · El primer integrante elige el cine y sede",
    ciudad: "Todo el Perú",
    fecha: "",
    hora: "",
    cupo_max: 8,
    creador_id: null,
    creador_nombre: "Por asignar (primer integrante)",
    por_definir: true,
    descripcion: "Plan abierto en todo el Perú. La primera persona que ingrese configura el departamento, la zona, el cine, la fecha y la hora.",
    miembros: [],
    mensajes: []
  },
  "plan-karaoke-peru": {
    id: "plan-karaoke-peru",
    es_fijo: true,
    titulo: "Karaoke",
    interes: "Música",
    departamento: "Por definir",
    zona: "Por definir",
    lugar: "Por definir · El primer integrante elige el local",
    ciudad: "Todo el Perú",
    fecha: "",
    hora: "",
    cupo_max: 10,
    creador_id: null,
    creador_nombre: "Por asignar (primer integrante)",
    por_definir: true,
    descripcion: "Reunión grupal para cantar en karaoke. Quien ingrese primero configura el departamento, la zona, el local, la fecha y la hora.",
    miembros: [],
    mensajes: []
  },
  "plan-paintball-peru": {
    id: "plan-paintball-peru",
    es_fijo: true,
    titulo: "Paintball",
    interes: "Deportes",
    departamento: "Por definir",
    zona: "Por definir",
    lugar: "Por definir · El primer integrante elige el campo",
    ciudad: "Todo el Perú",
    fecha: "",
    hora: "",
    cupo_max: 10,
    creador_id: null,
    creador_nombre: "Por asignar (primer integrante)",
    por_definir: true,
    descripcion: "Partida grupal de paintball. La primera persona que ingrese define el departamento, la zona, el campo, la fecha y la hora.",
    miembros: [],
    mensajes: []
  },
  "plan-playa-peru": {
    id: "plan-playa-peru",
    es_fijo: true,
    titulo: "Salida a la playa",
    interes: "Senderismo",
    departamento: "Por definir",
    zona: "Por definir",
    lugar: "Por definir · El primer integrante elige la playa",
    ciudad: "Todo el Perú",
    fecha: "",
    hora: "",
    cupo_max: 12,
    creador_id: null,
    creador_nombre: "Por asignar (primer integrante)",
    por_definir: true,
    descripcion: "Salida grupal a la playa. Quien ingrese primero configura el departamento, la zona, la playa/punto de encuentro, la fecha y la hora.",
    miembros: [],
    mensajes: []
  }
};

const tabBtnLogin = document.getElementById("tabBtnLogin");
const tabBtnRegistro = document.getElementById("tabBtnRegistro");
const formLogin = document.getElementById("formLogin");
const formRegistro = document.getElementById("formRegistro");
const authError = document.getElementById("authError");

const modalConfigPlan = document.getElementById("modalConfigPlanBackdrop");
const formConfigPlan = document.getElementById("formConfigPlan");

function mostrarError(msg) {
  authError.textContent = msg;
  authError.classList.remove("oculto");
}

function ocultarError() {
  authError.textContent = "";
  authError.classList.add("oculto");
}

function calcularEdad(fechaNacStr) {
  if (!fechaNacStr) return null;
  const [y, m, d] = fechaNacStr.split("-").map(Number);
  const hoy = new Date();
  let edad = hoy.getFullYear() - y;
  const diffMes = hoy.getMonth() + 1 - m;
  if (diffMes < 0 || (diffMes === 0 && hoy.getDate() < d)) {
    edad--;
  }
  return edad;
}

function cambiarPestana(modo) {
  ocultarError();
  const esLogin = modo === "login";
  tabBtnLogin.classList.toggle("activa", esLogin);
  tabBtnRegistro.classList.toggle("activa", !esLogin);
  formLogin.classList.toggle("oculto", !esLogin);
  formRegistro.classList.toggle("oculto", esLogin);
}

function esPlanFijo(plan) {
  return Boolean(plan?.es_fijo || plan?.esFijo || PLANTILLAS_PLANES_FIJOS[plan?.id]);
}

async function guardarPlanEnSupabase(plan) {
  const payload = {
    id: String(plan.id),
    es_fijo: esPlanFijo(plan),
    titulo: plan.titulo,
    interes: plan.interes,
    departamento: plan.departamento,
    zona: plan.zona,
    lugar: plan.lugar,
    ciudad: plan.ciudad,
    fecha: plan.fecha || "",
    hora: plan.hora || "",
    cupo_max: plan.cupo_max ?? plan.cupoMax ?? 8,
    creador_id: plan.creador_id ?? null,
    creador_nombre: plan.creador_nombre ?? plan.creador ?? "",
    por_definir: Boolean(plan.por_definir ?? plan.porDefinir),
    descripcion: plan.descripcion || "",
    miembros: Array.isArray(plan.miembros) ? plan.miembros : [],
    mensajes: Array.isArray(plan.mensajes) ? plan.mensajes : []
  };

  const { error } = await supabase.from("plans").upsert(payload);
  if (error) {
    console.error("Error guardando plan en Supabase:", error);
  }
}

async function eliminarPlanEnSupabase(id) {
  const { error } = await supabase.from("plans").delete().eq("id", String(id));
  if (error) {
    console.error("Error eliminando plan en Supabase:", error);
  }
}

async function reiniciarPlanFijo(id) {
  const plantilla = PLANTILLAS_PLANES_FIJOS[id];
  if (!plantilla) return;

  const planLimpio = {
    ...plantilla,
    miembros: [],
    mensajes: []
  };

  estado.planes = estado.planes.map((p) => (p.id === id ? planLimpio : p));

  if (estado.planChatId === id) {
    estado.planChatId = null;
    document.getElementById("modalChatBackdrop")?.classList.remove("abierto");
  }

  await guardarPlanEnSupabase(planLimpio);
}

function abrirModalPlan(plan, modo) {
  planPendienteConfigId = plan.id;
  modoModalPlan = modo;

  const esEdicion = modo === "editar";
  const fijo = esPlanFijo(plan);
  const cupoActual = plan.cupo_max ?? plan.cupoMax ?? 8;
  const estaPorDefinir = Boolean(plan.por_definir ?? plan.porDefinir);

  document.getElementById("configPlanTitulo").textContent = esEdicion
    ? `Editar plan: ${plan.titulo}`
    : `Configurar: ${plan.titulo}`;

  document.getElementById("configPlanSubtitulo").textContent = esEdicion
    ? "Actualiza la ubicación, fecha, hora o detalles. Se avisará automáticamente en el chat grupal."
    : "Eres la primera persona en entrar a este grupo. Define los datos del encuentro para que los demás se sumen.";

  document.getElementById("campoCfgTitulo").classList.toggle("oculto", !esEdicion || fijo);
  document.getElementById("campoCfgCupo").classList.toggle("oculto", !esEdicion || fijo);

  document.getElementById("cfgTitulo").value = plan.titulo || "";
  document.getElementById("cfgDepartamento").value =
    plan.departamento && plan.departamento !== "Por definir"
      ? plan.departamento
      : estado.usuario?.ciudad || "";
  document.getElementById("cfgZona").value =
    plan.zona && plan.zona !== "Por definir" ? plan.zona : "";
  document.getElementById("cfgLugar").value =
    esEdicion && !estaPorDefinir ? plan.lugar : "";
  document.getElementById("cfgFecha").value =
    plan.fecha || new Date(Date.now() + 86400000).toISOString().split("T")[0];
  document.getElementById("cfgHora").value = plan.hora || "18:00";
  document.getElementById("cfgCupo").value = cupoActual;
  document.getElementById("cfgDesc").value = esEdicion ? plan.descripcion : "";

  document.getElementById("btnSubmitConfigPlan").textContent = esEdicion
    ? "Guardar cambios"
    : "Guardar y unirme";

  modalConfigPlan?.classList.add("abierto");
}

document.getElementById("btnCerrarConfigPlan")?.addEventListener("click", () => {
  planPendienteConfigId = null;
  modalConfigPlan?.classList.remove("abierto");
});

modalConfigPlan?.addEventListener("click", (e) => {
  if (e.target === modalConfigPlan) {
    planPendienteConfigId = null;
    modalConfigPlan.classList.remove("abierto");
  }
});

formConfigPlan?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estado.usuario || !planPendienteConfigId) return;

  const tituloEditado = document.getElementById("cfgTitulo").value.trim();
  const departamento = document.getElementById("cfgDepartamento").value.trim();
  const zona = document.getElementById("cfgZona").value.trim();
  const lugar = document.getElementById("cfgLugar").value.trim();
  const fecha = document.getElementById("cfgFecha").value;
  const hora = document.getElementById("cfgHora").value;
  const cupoEditado = parseInt(document.getElementById("cfgCupo").value, 10);
  const descExtra = document.getElementById("cfgDesc").value.trim();

  let planActualizado = null;

  estado.planes = estado.planes.map((p) => {
    if (p.id !== planPendienteConfigId) return p;

    const fijo = esPlanFijo(p);
    const cupoBase = p.cupo_max ?? p.cupoMax ?? 8;

    if (modoModalPlan === "editar") {
      const nuevoCupo =
        !fijo && !Number.isNaN(cupoEditado)
          ? Math.max(cupoEditado, p.miembros.length)
          : cupoBase;

      planActualizado = {
        ...p,
        titulo: !fijo && tituloEditado ? tituloEditado : p.titulo,
        departamento,
        zona,
        lugar,
        ciudad: `${zona}, ${departamento}`,
        fecha,
        hora,
        cupo_max: nuevoCupo,
        descripcion: descExtra || p.descripcion,
        mensajes: [
          ...p.mensajes,
          {
            autor: "PuntoComún",
            texto: `${estado.usuario.nombre} actualizó el plan: ${lugar} (${zona}, ${departamento}) · ${fecha} a las ${hora}.`,
            propio: false
          }
        ]
      };
      return planActualizado;
    }

    planActualizado = {
      ...p,
      departamento,
      zona,
      lugar,
      ciudad: `${zona}, ${departamento}`,
      fecha,
      hora,
      creador_id: estado.usuario.id,
      creador_nombre: estado.usuario.nombre,
      por_definir: false,
      descripcion: descExtra || p.descripcion,
      miembros: [`${estado.usuario.nombre} (Org.)`],
      mensajes: [
        {
          autor: "PuntoComún",
          texto: `${estado.usuario.nombre} configuró el plan en ${lugar} (${zona}, ${departamento}) para el ${fecha} a las ${hora}.`,
          propio: false
        }
      ]
    };
    return planActualizado;
  });

  planPendienteConfigId = null;
  modalConfigPlan.classList.remove("abierto");
  if (planActualizado) {
    await guardarPlanEnSupabase(planActualizado);
  }
  refrescarVistas();
});

const handlersPlanes = {
  onToggleUnirse: async (id) => {
    if (!estado.usuario) return;
    const planObjetivo = estado.planes.find((p) => p.id === id);
    if (!planObjetivo) return;

    const estaPorDefinir = Boolean(planObjetivo.por_definir ?? planObjetivo.porDefinir);
    if (!estaUnido(planObjetivo) && planObjetivo.miembros.length === 0 && estaPorDefinir) {
      abrirModalPlan(planObjetivo, "configurar");
      return;
    }

    let planModificado = null;

    estado.planes = estado.planes.map((p) => {
      if (p.id !== id) return p;
      const cupoMax = p.cupo_max ?? p.cupoMax ?? 8;

      if (estaUnido(p)) {
        const restantes = p.miembros.filter(
          (m) => m !== estado.usuario.nombre && m !== `${estado.usuario.nombre} (Org.)`
        );
        if (esPlanFijo(p) && restantes.length === 0) {
          planModificado = { ...PLANTILLAS_PLANES_FIJOS[p.id], miembros: [], mensajes: [] };
          return planModificado;
        }
        const eraOrganizador = p.creador_id === estado.usuario.id;
        if (eraOrganizador && restantes.length > 0) {
          const nuevoOrgNombre = restantes[0].replace(" (Org.)", "");
          const miembrosActualizados = restantes.map((m, idx) =>
            idx === 0 && !m.endsWith(" (Org.)") ? `${m} (Org.)` : m
          );
          planModificado = {
            ...p,
            creador_id: null,
            creador_nombre: nuevoOrgNombre,
            miembros: miembrosActualizados,
            mensajes: [
              ...p.mensajes,
              {
                autor: "PuntoComún",
                texto: `${estado.usuario.nombre} salió del grupo. ${nuevoOrgNombre} asume como organizador.`,
                propio: false
              }
            ]
          };
          return planModificado;
        }
        planModificado = { ...p, miembros: restantes };
        return planModificado;
      }

      if (p.miembros.length >= cupoMax) return p;
      planModificado = { ...p, miembros: [...p.miembros, estado.usuario.nombre] };
      return planModificado;
    });

    if (planModificado) {
      await guardarPlanEnSupabase(planModificado);
    }
    refrescarVistas();
  },
  onEditar: (id) => {
    if (!estado.usuario) return;
    const planObjetivo = estado.planes.find((p) => p.id === id);
    if (!planObjetivo) return;
    abrirModalPlan(planObjetivo, "editar");
  },
  onEliminar: async (id) => {
    if (!estado.usuario) return;
    const planObjetivo = estado.planes.find((p) => p.id === id);
    if (!planObjetivo) return;

    if (esPlanFijo(planObjetivo)) {
      if (!confirm("¿Confirmar que el plan ya se concretó? Volverá a 0 integrantes para que alguien más lo configure.")) {
        return;
      }
      await reiniciarPlanFijo(id);
      refrescarVistas();
      return;
    }

    if (!confirm("¿Confirmar que el plan ya se concretó? Se eliminará de los planes activos.")) return;
    estado.planes = estado.planes.filter((p) => p.id !== id);
    await eliminarPlanEnSupabase(id);
    refrescarVistas();
  },
  onAbrirChat: (id) => abrirChat(id)
};

function refrescarVistas() {
  renderExplorar(handlersPlanes);
  renderMisPlanes(handlersPlanes);
  renderPerfil(() => renderExplorar(handlersPlanes));
}

function abrirPantallaPresentacion() {
  if (!estado.usuario) return;
  fotoPresentacionTemp = estado.usuario.foto_url || estado.usuario.foto || "";
  pintarAvatar(document.getElementById("presAvatarPreview"), estado.usuario);

  const errBox = document.getElementById("presentacionError");
  errBox.textContent = "";
  errBox.classList.add("oculto");

  document.getElementById("vistaAuth").classList.add("oculto");
  document.getElementById("vistaApp").classList.add("oculto");
  document.getElementById("vistaPresentacion").classList.remove("oculto");
}

async function iniciarApp() {
  if (!estado.sesion || !estado.sesion.user) {
    document.getElementById("vistaApp").classList.add("oculto");
    document.getElementById("vistaPresentacion").classList.add("oculto");
    document.getElementById("vistaAuth").classList.remove("oculto");
    return;
  }

  if (!estado.usuario) {
    await cargarPerfilActual(estado.sesion.user);
  }

  if (!estado.usuario) {
    estado.usuario = {
      id: estado.sesion.user.id,
      email: estado.sesion.user.email || "",
      nombre: estado.sesion.user.user_metadata?.nombre || "Usuario",
      ciudad: estado.sesion.user.user_metadata?.ciudad || "Perú",
      gustos: [...gustosTemp],
      perfil_completado: false
    };
  }

  const perfilListo = Boolean(estado.usuario.perfil_completado ?? estado.usuario.perfilCompletado);
  if (!perfilListo) {
    abrirPantallaPresentacion();
    return;
  }

  await cargarPlanesDesdeSupabase();

  document.getElementById("vistaAuth").classList.add("oculto");
  document.getElementById("vistaPresentacion").classList.add("oculto");
  document.getElementById("vistaApp").classList.remove("oculto");
  document.getElementById("headerCiudad").textContent = `${estado.usuario.ciudad} · ${estado.usuario.nombre}`;

  prepararSelectIntereses();
  renderFiltros(handlersPlanes);
  refrescarVistas();
}

// --- EVENTOS PRESENTACIÓN DE BIENVENIDA ---
document.getElementById("presFotoInput")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (estado.usuario?.id) {
      fotoPresentacionTemp = await subirFotoPerfil(file, estado.usuario.id);
    } else {
      fotoPresentacionTemp = await comprimirImagenArchivo(file, 240);
    }
    const preview = document.getElementById("presAvatarPreview");
    preview.innerHTML = `<img src="${fotoPresentacionTemp}" alt="Vista previa" />`;
  } catch (err) {
    console.error("Error subiendo foto en presentación:", err);
  }
});

document.getElementById("formPresentacion")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estado.usuario) return;

  const errBox = document.getElementById("presentacionError");
  errBox.classList.add("oculto");

  const fechaNac = document.getElementById("presFechaNac").value;
  const edadCalculada = calcularEdad(fechaNac);

  if (edadCalculada === null || edadCalculada < 18 || edadCalculada > 100) {
    errBox.textContent = "Debes ser mayor de 18 años para participar en encuentros grupales.";
    errBox.classList.remove("oculto");
    return;
  }

  const genero = document.getElementById("presGenero").value;
  const ocupacion = document.getElementById("presOcupacion").value.trim();
  const bio = document.getElementById("presBio").value.trim();

  // Guardamos solo la edad calculada y datos de presentación; la fecha de nacimiento NO se guarda
  const actualizaciones = {
    id: estado.usuario.id,
    nombre: estado.usuario.nombre,
    ciudad: estado.usuario.ciudad,
    gustos: estado.usuario.gustos || [],
    foto_url: fotoPresentacionTemp || estado.usuario.foto_url || "",
    edad: edadCalculada,
    genero,
    ocupacion,
    bio,
    perfil_completado: true
  };

  const { error } = await supabase.from("profiles").upsert(actualizaciones);
  if (error) {
    errBox.textContent = "No se pudo guardar tu presentación. Inténtalo de nuevo.";
    errBox.classList.remove("oculto");
    return;
  }

  estado.usuario = {
    ...estado.usuario,
    ...actualizaciones,
    foto: actualizaciones.foto_url,
    perfilCompletado: true
  };

  // Limpiamos el campo de fecha de nacimiento del DOM por privacidad
  document.getElementById("presFechaNac").value = "";

  await iniciarApp();
});

// --- EVENTOS EDICIÓN DE FOTO Y PRESENTACIÓN EN MI PERFIL ---
document.getElementById("perfilFotoInput")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file || !estado.usuario) return;
  try {
    const nuevaFoto = await subirFotoPerfil(file, estado.usuario.id);
    estado.usuario.foto_url = nuevaFoto;
    estado.usuario.foto = nuevaFoto;
    renderPerfil(() => renderExplorar(handlersPlanes));
  } catch (err) {
    console.error("Error actualizando foto de perfil:", err);
  }
});

const formEditarPerfil = document.getElementById("formEditarPerfil");
document.getElementById("btnEditarPerfilBio")?.addEventListener("click", () => {
  if (!estado.usuario) return;
  document.getElementById("editPerfilOcupacion").value = estado.usuario.ocupacion || "";
  document.getElementById("editPerfilGenero").value = estado.usuario.genero || "Prefiero no decirlo";
  document.getElementById("editPerfilBio").value = estado.usuario.bio || "";
  formEditarPerfil.classList.remove("oculto");
});

document.getElementById("btnCancelarEditarPerfil")?.addEventListener("click", () => {
  formEditarPerfil.classList.add("oculto");
});

formEditarPerfil?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estado.usuario) return;
  const ocupacion = document.getElementById("editPerfilOcupacion").value.trim();
  const genero = document.getElementById("editPerfilGenero").value;
  const bio = document.getElementById("editPerfilBio").value.trim();

  await supabase
    .from("profiles")
    .update({ ocupacion, genero, bio })
    .eq("id", estado.usuario.id);

  estado.usuario.ocupacion = ocupacion;
  estado.usuario.genero = genero;
  estado.usuario.bio = bio;
  formEditarPerfil.classList.add("oculto");
  renderPerfil(() => renderExplorar(handlersPlanes));
});

tabBtnLogin.addEventListener("click", () => cambiarPestana("login"));
tabBtnRegistro.addEventListener("click", () => cambiarPestana("registro"));

document.querySelectorAll("#contenedorGustosRegistro .tag-gusto").forEach((btn) => {
  btn.addEventListener("click", () => {
    const gusto = btn.dataset.gusto;
    if (gustosTemp.includes(gusto)) {
      if (gustosTemp.length > 3) {
        gustosTemp = gustosTemp.filter((g) => g !== gusto);
        btn.classList.remove("seleccionado");
      }
    } else {
      gustosTemp.push(gusto);
      btn.classList.add("seleccionado");
    }
  });
});

formRegistro.addEventListener("submit", async (e) => {
  e.preventDefault();
  ocultarError();

  if (gustosTemp.length < 3) {
    mostrarError("Elige al menos 3 intereses.");
    return;
  }

  const nombre = document.getElementById("regNombre").value.trim();
  const email = document.getElementById("regEmail").value.trim().toLowerCase();
  const password = document.getElementById("regPassword").value;
  const ciudad = document.getElementById("regCiudad").value.trim();

  const res = await registrarUsuarioSupabase({
    nombre,
    email,
    password,
    ciudad,
    gustos: [...gustosTemp]
  });

  if (!res.ok) {
    mostrarError(res.mensaje);
    return;
  }

  if (res.requiereConfirmacionEmail) {
    mostrarError("Cuenta creada. Revisa tu correo para confirmar tu cuenta y luego inicia sesión.");
    cambiarPestana("login");
    return;
  }

  const { data: sessionData } = await supabase.auth.getSession();
  estado.sesion = sessionData?.session || null;
  await iniciarApp();
});

formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  ocultarError();

  const email = document.getElementById("loginEmail").value.trim().toLowerCase();
  const password = document.getElementById("loginPassword").value;

  const res = await iniciarSesionSupabase(email, password);
  if (!res.ok) {
    mostrarError(res.mensaje);
    return;
  }

  const { data: sessionData } = await supabase.auth.getSession();
  estado.sesion = sessionData?.session || null;
  await iniciarApp();
});

document.getElementById("inputBuscar").addEventListener("input", (e) => {
  estado.textoBusqueda = e.target.value;
  renderExplorar(handlersPlanes);
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("activo"));
    btn.classList.add("activo");

    const target = btn.dataset.tab;
    ["tabExplorar", "tabMisPlanes", "tabPerfil"].forEach((id) => {
      document.getElementById(id).classList.toggle("oculto", id !== target);
    });
  });
});

const modalCrear = document.getElementById("modalCrearBackdrop");
document.getElementById("btnAbrirCrear").addEventListener("click", () => {
  if (!estado.usuario) return;
  document.getElementById("planDepartamento").value = estado.usuario.ciudad || "";
  modalCrear.classList.add("abierto");
});
document.getElementById("btnCerrarCrear").addEventListener("click", () => modalCrear.classList.remove("abierto"));
modalCrear.addEventListener("click", (e) => {
  if (e.target === modalCrear) modalCrear.classList.remove("abierto");
});

document.getElementById("formCrearPlan").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estado.usuario) return;

  const departamento = document.getElementById("planDepartamento").value.trim();
  const zona = document.getElementById("planZona").value.trim();

  const nuevo = {
    id: String(Date.now()),
    es_fijo: false,
    titulo: document.getElementById("planTitulo").value.trim(),
    interes: document.getElementById("planInteres").value,
    departamento,
    zona,
    lugar: document.getElementById("planLugar").value.trim(),
    ciudad: `${zona}, ${departamento}`,
    fecha: document.getElementById("planFecha").value,
    hora: document.getElementById("planHora").value,
    cupo_max: parseInt(document.getElementById("planCupo").value, 10),
    creador_id: estado.usuario.id,
    creador_nombre: estado.usuario.nombre,
    por_definir: false,
    descripcion: document.getElementById("planDesc").value.trim() || "Encuentro grupal abierto por intereses comunes.",
    miembros: [`${estado.usuario.nombre} (Org.)`],
    mensajes: [
      { autor: "PuntoComún", texto: "Grupo creado. Usen este chat para coordinar el encuentro.", propio: false }
    ]
  };

  estado.planes.unshift(nuevo);
  await guardarPlanEnSupabase(nuevo);
  e.target.reset();
  prepararSelectIntereses();
  modalCrear.classList.remove("abierto");
  estado.filtroActivo = "Todos";
  renderFiltros(handlersPlanes);
  refrescarVistas();
});

const modalChat = document.getElementById("modalChatBackdrop");
document.getElementById("btnCerrarChat").addEventListener("click", () => modalChat.classList.remove("abierto"));
modalChat.addEventListener("click", (e) => {
  if (e.target === modalChat) modalChat.classList.remove("abierto");
});

document.getElementById("formChat").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!estado.usuario || !estado.planChatId) return;

  const input = document.getElementById("inputMensaje");
  const texto = input.value.trim();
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
    await guardarPlanEnSupabase(planActualizado);
  }
  input.value = "";
  abrirChat(estado.planChatId);
});

document.getElementById("btnCerrarSesion").addEventListener("click", async () => {
  await cerrarSesionSupabase();
  document.getElementById("vistaApp").classList.add("oculto");
  document.getElementById("vistaPresentacion").classList.add("oculto");
  document.getElementById("vistaAuth").classList.remove("oculto");
  cambiarPestana("login");
  formLogin.reset();
});

supabase.auth.onAuthStateChange(async (_event, session) => {
  estado.sesion = session;
  if (!session) {
    estado.usuario = null;
  }
  await iniciarApp();
});

const { data: sessionInicial } = await supabase.auth.getSession();
estado.sesion = sessionInicial?.session || null;
await iniciarApp();