import { supabase } from "./supabaseClient.js";
import { estado, estaUnido, esCreador, LISTA_INTERESES } from "./estado.js";

function esUrlSegura(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

export function renderAvatarHtml(nombre, fotoUrl = "", tamanoPx = 28) {
  const inicial = (nombre || "?").replace(" (Org.)", "").trim().charAt(0).toUpperCase() || "?";
  if (esUrlSegura(fotoUrl)) {
    return `<span class="avatar-circle" style="width:${tamanoPx}px;height:${tamanoPx}px;min-width:${tamanoPx}px;font-size:${Math.round(tamanoPx * 0.42)}px;display:inline-flex;vertical-align:middle;"><img src="${fotoUrl}" alt="Foto de ${inicial}" /></span>`;
  }
  return `<span class="avatar-circle" style="width:${tamanoPx}px;height:${tamanoPx}px;min-width:${tamanoPx}px;font-size:${Math.round(tamanoPx * 0.42)}px;display:inline-flex;vertical-align:middle;">${inicial}</span>`;
}

export function comprimirImagenArchivo(file, maxSize = 240) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxSize) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          }
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function comprimirImagenBlob(file, maxSize = 240) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxSize) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          }
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("No se pudo generar la imagen comprimida"))),
          "image/jpeg",
          0.82
        );
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function subirFotoPerfil(file, userId) {
  if (!file || !userId) {
    throw new Error("Falta el archivo de imagen o el ID de usuario.");
  }

  const blob = await comprimirImagenBlob(file, 240);
  const filePath = `${userId}/avatar.jpg`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(filePath, blob, {
      upsert: true,
      contentType: "image/jpeg",
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
  const publicUrl = `${data.publicUrl}?t=${Date.now()}`;

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ foto_url: publicUrl })
    .eq("id", userId);

  if (updateError) {
    throw updateError;
  }

  return publicUrl;
}

export function pintarAvatar(contenedor, usuario) {
  if (!contenedor || !usuario) return;
  const foto = usuario.foto_url || usuario.foto;
  if (foto) {
    contenedor.innerHTML = `<img src="${foto}" alt="Foto de ${usuario.nombre}" />`;
  } else {
    contenedor.textContent = usuario.nombre.charAt(0).toUpperCase();
  }
}

export function renderPerfil(onCambioGustos) {
  if (!estado.usuario) return;
  const u = estado.usuario;

  pintarAvatar(document.getElementById("perfilInicial"), u);
  document.getElementById("perfilNombre").textContent = u.edad ? `${u.nombre}, ${u.edad} años` : u.nombre;

  const detalles = [u.ocupacion, u.genero].filter(Boolean).join(" · ");
  document.getElementById("perfilMeta").textContent = detalles || "Perfil sin presentación";

  document.getElementById("perfilEmail").textContent = u.email;
  document.getElementById("perfilCiudad").textContent = `${u.ciudad} · Cuenta autenticada ✓`;

  const bioTexto = document.getElementById("perfilBioTexto");
  if (bioTexto) {
    bioTexto.textContent = u.bio || "Aún no agregaste una descripción. Usa 'Editar presentación' para contar algo sobre ti.";
  }

  document.getElementById("statUnidos").textContent = estado.planes.filter((p) => estaUnido(p)).length;
  document.getElementById("statCreados").textContent = estado.planes.filter((p) => esCreador(p)).length;
  document.getElementById("statGustos").textContent = u.gustos.length;

  const cont = document.getElementById("contenedorGustosPerfil");
  cont.innerHTML = "";
  LISTA_INTERESES.forEach((gusto) => {
    const activo = u.gustos.includes(gusto);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tag-gusto ${activo ? "seleccionado" : ""}`;
    btn.textContent = gusto;
    btn.addEventListener("click", async () => {
      if (activo && u.gustos.length <= 1) return;
      u.gustos = activo ? u.gustos.filter((g) => g !== gusto) : [...u.gustos, gusto];
      await supabase
        .from("profiles")
        .update({ gustos: u.gustos })
        .eq("id", u.id);
      renderPerfil(onCambioGustos);
      onCambioGustos();
    });
    cont.appendChild(btn);
  });
}
