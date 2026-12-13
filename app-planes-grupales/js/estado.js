import { supabase } from "./supabaseClient.js";

export const LISTA_INTERESES = [
  "Música", "Gaming", "Deportes", "Juegos de mesa",
  "Cine y series", "Lectura y café", "Senderismo", "Tecnología"
];

export const PLANES_INICIALES = [
  {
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
  {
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
  {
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
  {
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
];

export const estado = {
  sesion: null,
  usuario: null, // Perfil desde public.profiles + email de auth
  perfilesPorNombre: {},
  planes: [...PLANES_INICIALES],
  filtroActivo: "Todos",
  textoBusqueda: "",
  planChatId: null
};

export async function cargarPerfilActual(authUser) {
  if (!authUser) {
    estado.usuario = null;
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) {
    console.error("Error cargando perfil:", error);
    return null;
  }

  if (!data) {
    estado.usuario = null;
    return null;
  }

  estado.usuario = {
    ...data,
    email: authUser.email || "",
    gustos: Array.isArray(data.gustos) ? data.gustos : []
  };

  return estado.usuario;
}

export async function cargarPerfilesPublicos() {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, nombre, foto_url, ocupacion, ciudad");

  if (error) {
    console.error("Error cargando perfiles públicos:", error);
    return {};
  }

  const mapa = {};
  (data || []).forEach((perf) => {
    if (perf.nombre) {
      mapa[perf.nombre.trim().toLowerCase()] = perf;
    }
  });

  estado.perfilesPorNombre = mapa;
  return mapa;
}

export function obtenerFotoPorNombre(nombreConOpcionalOrg) {
  if (!nombreConOpcionalOrg) return "";
  const limpio = nombreConOpcionalOrg.replace(" (Org.)", "").trim().toLowerCase();
  if (estado.usuario && estado.usuario.nombre?.trim().toLowerCase() === limpio) {
    return estado.usuario.foto_url || estado.usuario.foto || "";
  }
  const perfil = estado.perfilesPorNombre?.[limpio];
  return perfil?.foto_url || "";
}

export async function cargarPlanesDesdeSupabase() {
  const { data, error } = await supabase
    .from("plans")
    .select("*")
    .order("creado_en", { ascending: true });

  if (error) {
    console.error("Error cargando planes:", error);
    return estado.planes;
  }

  const planesBD = Array.isArray(data) ? data : [];
  const idsExistentes = new Set(planesBD.map((p) => p.id));
  const fijosFaltantes = PLANES_INICIALES.filter((fijo) => !idsExistentes.has(fijo.id));

  estado.planes = [...fijosFaltantes, ...planesBD].map((p) => ({
    ...p,
    miembros: Array.isArray(p.miembros) ? p.miembros : [],
    mensajes: Array.isArray(p.mensajes) ? p.mensajes : []
  }));

  return estado.planes;
}

export async function iniciarSesionSupabase(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password
  });

  if (error) {
    return { ok: false, mensaje: error.message || "No se pudo iniciar sesión." };
  }

  estado.sesion = data.session;
  await cargarPerfilActual(data.user);
  return { ok: true, user: data.user, perfil: estado.usuario };
}

export async function registrarUsuarioSupabase({ nombre, email, password, ciudad, gustos }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        nombre: nombre.trim(),
        ciudad: ciudad.trim()
      }
    }
  });

  if (error) {
    return { ok: false, mensaje: error.message || "No se pudo crear la cuenta." };
  }

  if (data.user && data.session) {
    estado.sesion = data.session;
    const { error: errPerfil } = await supabase.from("profiles").upsert({
      id: data.user.id,
      nombre: nombre.trim(),
      ciudad: ciudad.trim(),
      gustos,
      perfil_completado: false
    });

    if (errPerfil) {
      return { ok: false, mensaje: "Cuenta creada, pero falló al guardar perfil inicial." };
    }

    await cargarPerfilActual(data.user);
  }

  return {
    ok: true,
    user: data.user,
    requiereConfirmacionEmail: !data.session
  };
}

export async function cerrarSesionSupabase() {
  await supabase.auth.signOut();
  estado.sesion = null;
  estado.usuario = null;
  estado.perfilesPorNombre = {};
  estado.planChatId = null;
}

export function formatearFecha(fechaStr, horaStr) {
  if (!fechaStr) return "Fecha por definir";
  const [y, m, d] = fechaStr.split("-");
  return horaStr ? `${d}/${m}/${y} · ${horaStr}` : `${d}/${m}/${y}`;
}

export function estaUnido(plan) {
  if (!estado.usuario) return false;
  const miembros = Array.isArray(plan.miembros) ? plan.miembros : [];
  return miembros.some(
    (m) => m === estado.usuario.nombre || m === `${estado.usuario.nombre} (Org.)`
  );
}

export function esCreador(plan) {
  if (!estado.usuario) return false;
  return Boolean(plan.creador_id && plan.creador_id === estado.usuario.id);
}
