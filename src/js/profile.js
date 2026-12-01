import {
    guardarPreferenciasLocales,
    obtenerPreferenciasLocales
} from "./storage.js";
import { obtenerCatalogoIntereses } from "./catalogo-intereses.js";

const endpointFeeds = "includes/crud_preferencias.php";
const endpointArchivos = "includes/upload_avatar.php";
const panel = document.getElementById("panel-perfil");
const botonAbrir = document.getElementById("abrir-perfil");
const estado = document.getElementById("estado-perfil");
const catalogo = obtenerCatalogoIntereses();
let usuarioActual = null;
let interesesActuales = new Set();
let feedsActuales = [];

function mostrarEstado(texto, tipo = "") {
    estado.textContent = texto;
    estado.dataset.tipo = tipo;
}

async function solicitarJson(url, opciones = {}) {
    const respuesta = await fetch(url, {
        credentials: "same-origin",
        ...opciones,
        headers: {
            Accept: "application/json",
            ...(opciones.headers || {})
        }
    });

    let resultado;
    try {
        resultado = await respuesta.json();
    } catch {
        throw new Error("El servidor devolvió una respuesta que no se pudo leer.");
    }

    if (!respuesta.ok || !resultado.ok) {
        throw new Error(resultado.error || "La solicitud no se pudo completar.");
    }
    return resultado;
}

function actualizarDatosLocales(usuario, intereses) {
    const locales = obtenerPreferenciasLocales();
    guardarPreferenciasLocales({
        tema: locales.tema,
        campus: usuario.campus_clave || locales.campus,
        intereses: intereses || locales.intereses,
        usuario: {
            ...(locales.usuario || {}),
            nickname: usuario.nickname,
            correo: usuario.correo,
            campus: usuario.campus_clave || locales.campus,
            foto_perfil: usuario.foto_perfil || null
        }
    });
}

function mostrarUsuario(usuario) {
    usuarioActual = usuario;
    document.getElementById("perfil-nombre-visible").textContent = usuario.nickname || "Estudiante UADY";
    document.getElementById("perfil-correo").textContent = usuario.correo || "";
    document.getElementById("perfil-campus").textContent = usuario.campus_nombre || usuario.campus_clave || "";
    document.getElementById("perfil-nickname").value = usuario.nickname || "";
    document.getElementById("usuario-sesion").textContent = usuario.nickname ? `Hola, ${usuario.nickname}` : "";

    const imagen = document.getElementById("foto-perfil");
    const inicial = document.getElementById("inicial-perfil");
    if (usuario.foto_perfil) {
        imagen.src = usuario.foto_perfil;
        imagen.hidden = false;
        inicial.hidden = true;
    } else {
        imagen.removeAttribute("src");
        imagen.hidden = true;
        inicial.textContent = (usuario.nickname || "U").charAt(0).toUpperCase();
        inicial.hidden = false;
    }
}

function listaCatalogoUnica() {
    const porTema = new Map();
    Object.values(catalogo).flat().forEach((interes) => {
        if (!porTema.has(interes.valor)) porTema.set(interes.valor, interes);
    });
    return Array.from(porTema.values());
}

function renderizarIntereses(seleccionados) {
    const contenedor = document.getElementById("opciones-perfil-intereses");
    const campus = usuarioActual?.campus_clave || obtenerPreferenciasLocales().campus || "Otros";
    const intereses = catalogo[campus] || catalogo.Otros;
    contenedor.replaceChildren();

    intereses.forEach((interes, indice) => {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "intereses";
        checkbox.value = interes.valor;
        checkbox.id = `perfil-interes-${indice}`;
        checkbox.checked = seleccionados.has(interes.valor);
        label.htmlFor = checkbox.id;
        label.append(checkbox, document.createTextNode(interes.etiqueta));
        contenedor.appendChild(label);
    });
}

async function cargarFeeds() {
    const resultado = await solicitarJson(endpointFeeds);
    if (!Array.isArray(resultado.datos)) {
        throw new Error("El servidor devolvió una lista de feeds inválida.");
    }
    feedsActuales = resultado.datos;
    return feedsActuales;
}

function inferirIntereses(feeds) {
    const preferenciasGuardadas = obtenerPreferenciasLocales().intereses;
    if (preferenciasGuardadas.length > 0) return new Set(preferenciasGuardadas);

    const urlsPorTema = new Map(listaCatalogoUnica().map((item) => [item.valor, item.rss]));
    return new Set(
        feeds
            .filter((feed) => urlsPorTema.get(feed.tema) === feed.url_rss)
            .map((feed) => feed.tema)
    );
}

function inferirInteresesDelRespaldo(feeds) {
    const urlsPorTema = new Map(listaCatalogoUnica().map((item) => [item.valor, item.rss]));
    return new Set(
        feeds
            .filter((feed) => urlsPorTema.get(feed.tema) === feed.url_rss)
            .map((feed) => feed.tema)
    );
}

async function cargarPerfil() {
    const [sesion, feeds] = await Promise.all([
        solicitarJson("includes/auth.php?accion=sesion"),
        cargarFeeds()
    ]);
    mostrarUsuario(sesion.datos);
    interesesActuales = inferirIntereses(feeds);
    renderizarIntereses(interesesActuales);
}

async function sincronizarIntereses(interesesDeseados) {
    await cargarFeeds();
    const catalogoPorTema = new Map(listaCatalogoUnica().map((item) => [item.valor, item.rss]));
    const eliminados = Array.from(interesesActuales).filter((tema) => !interesesDeseados.has(tema));
    const agregados = Array.from(interesesDeseados).filter((tema) => !interesesActuales.has(tema));

    for (const tema of eliminados) {
        const url = catalogoPorTema.get(tema);
        const feedsCoincidentes = feedsActuales.filter((feed) => feed.tema === tema && feed.url_rss === url);
        for (const feed of feedsCoincidentes) {
            await solicitarJson(`${endpointFeeds}?id=${encodeURIComponent(feed.id)}`, { method: "DELETE" });
        }
    }

    for (const tema of agregados) {
        const url = catalogoPorTema.get(tema);
        if (!url) throw new Error(`No se encontró el feed configurado para ${tema}.`);
        const yaExiste = feedsActuales.some((feed) => feed.url_rss === url);
        if (!yaExiste) {
            await solicitarJson(endpointFeeds, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tema, url_rss: url })
            });
        }
    }

    interesesActuales = interesesDeseados;
    feedsActuales = await cargarFeeds();
    actualizarDatosLocales(usuarioActual, Array.from(interesesActuales));
    renderizarIntereses(interesesActuales);
}

async function descargarArchivo(url, nombrePredeterminado) {
    const respuesta = await fetch(url, { credentials: "same-origin" });
    if (!respuesta.ok) {
        let mensaje = "No se pudo descargar el archivo.";
        try {
            const resultado = await respuesta.json();
            mensaje = resultado.error || mensaje;
        } catch {
            // Conserva el mensaje genérico si el servidor no devolvió JSON.
        }
        throw new Error(mensaje);
    }

    const archivo = await respuesta.blob();
    const enlace = document.createElement("a");
    const disposicion = respuesta.headers.get("Content-Disposition") || "";
    const nombre = disposicion.match(/filename="?([^";]+)"?/i)?.[1] || nombrePredeterminado;
    const urlTemporal = URL.createObjectURL(archivo);
    enlace.href = urlTemporal;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(urlTemporal), 1000);
}

botonAbrir.addEventListener("click", async () => {
    mostrarEstado("");
    panel.showModal();
    try {
        await cargarPerfil();
    } catch (error) {
        mostrarEstado(error.message, "error");
    }
});

document.getElementById("cerrar-panel-perfil").addEventListener("click", () => panel.close());

panel.addEventListener("click", (evento) => {
    if (evento.target === panel) panel.close();
});

document.getElementById("form-nickname").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = evento.currentTarget.querySelector('button[type="submit"]');
    boton.disabled = true;
    mostrarEstado("");

    try {
        const resultado = await solicitarJson("includes/auth.php?accion=actualizar_perfil", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nickname: document.getElementById("perfil-nickname").value.trim() })
        });
        mostrarUsuario(resultado.datos);
        actualizarDatosLocales(resultado.datos, Array.from(interesesActuales));
        mostrarEstado("Nombre de usuario actualizado.", "exito");
    } catch (error) {
        mostrarEstado(error.message, "error");
    } finally {
        boton.disabled = false;
    }
});

document.getElementById("form-intereses").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = evento.currentTarget.querySelector('button[type="submit"]');
    const seleccionados = new Set(
        Array.from(evento.currentTarget.querySelectorAll('input[name="intereses"]:checked'), (input) => input.value)
    );
    boton.disabled = true;
    mostrarEstado("");

    try {
        await sincronizarIntereses(seleccionados);
        mostrarEstado("Intereses actualizados.", "exito");
    } catch (error) {
        mostrarEstado(error.message, "error");
    } finally {
        boton.disabled = false;
    }
});

document.getElementById("archivo-avatar").addEventListener("change", async (evento) => {
    const campoArchivo = evento.currentTarget;
    const archivo = campoArchivo.files[0];
    if (!archivo) return;
    if (archivo.size > 2 * 1024 * 1024) {
        mostrarEstado("La foto no puede pesar más de 2 MB.", "error");
        campoArchivo.value = "";
        return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type)) {
        mostrarEstado("Selecciona una imagen JPG, PNG o WebP.", "error");
        campoArchivo.value = "";
        return;
    }

    const formulario = new FormData();
    formulario.append("avatar", archivo);
    campoArchivo.disabled = true;
    mostrarEstado("");
    try {
        const resultado = await solicitarJson(endpointArchivos, { method: "POST", body: formulario });
        mostrarUsuario({ ...usuarioActual, foto_perfil: resultado.datos.foto_perfil });
        actualizarDatosLocales(usuarioActual, Array.from(interesesActuales));
        mostrarEstado("Foto de perfil actualizada.", "exito");
    } catch (error) {
        mostrarEstado(error.message, "error");
    } finally {
        campoArchivo.disabled = false;
        campoArchivo.value = "";
    }
});

const zonaRespaldo = document.getElementById("zona-importar-respaldo");
const campoRespaldo = document.getElementById("archivo-respaldo");

async function importarRespaldo(archivo) {
    if (!archivo) return;
    mostrarEstado("");
    if (!archivo.name.toLowerCase().endsWith(".json")) {
        mostrarEstado("Selecciona el archivo JSON descargado como respaldo de feeds.", "error");
        return;
    }
    campoRespaldo.disabled = true;
    try {
        let respaldo;
        try {
            respaldo = JSON.parse(await archivo.text());
        } catch {
            throw new Error("El archivo no contiene un JSON válido.");
        }
        if (!respaldo || typeof respaldo !== "object" || !Array.isArray(respaldo.feeds)) {
            throw new Error("El archivo no tiene el formato de un respaldo de feeds.");
        }
        if (!respaldo.feeds.every((feed) =>
            feed && typeof feed.tema === "string" && typeof feed.url_rss === "string"
        )) {
            throw new Error("El respaldo contiene feeds con datos incompletos.");
        }

        const feedsActualesServidor = await cargarFeeds();
        const cantidadActual = feedsActualesServidor.length;
        const confirmacion = `El respaldo contiene ${respaldo.feeds.length} feed(s). ` +
            `Se reemplazarán tus ${cantidadActual} feed(s) actuales. ¿Continuar?`;
        if (!window.confirm(confirmacion)) return;

        const resultado = await solicitarJson(`${endpointFeeds}?accion=importar_respaldo`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ feeds: respaldo.feeds })
        });
        feedsActuales = resultado.datos;
        interesesActuales = inferirInteresesDelRespaldo(feedsActuales);
        if (usuarioActual) {
            actualizarDatosLocales(usuarioActual, Array.from(interesesActuales));
        }
        renderizarIntereses(interesesActuales);
        mostrarEstado(`Respaldo restaurado: ${feedsActuales.length} feed(s) actualizados.`, "exito");
    } catch (error) {
        mostrarEstado(error.message, "error");
    } finally {
        campoRespaldo.disabled = false;
        campoRespaldo.value = "";
    }
}

campoRespaldo.addEventListener("change", () => importarRespaldo(campoRespaldo.files[0]));

["dragenter", "dragover"].forEach((evento) => {
    zonaRespaldo.addEventListener(evento, (e) => {
        e.preventDefault();
        zonaRespaldo.classList.add("is-dragover");
    });
});

["dragleave", "drop"].forEach((evento) => {
    zonaRespaldo.addEventListener(evento, (e) => {
        e.preventDefault();
        zonaRespaldo.classList.remove("is-dragover");
    });
});

zonaRespaldo.addEventListener("drop", (evento) => {
    importarRespaldo(evento.dataTransfer.files[0]);
});

document.getElementById("exportar-feeds").addEventListener("click", async () => {
    mostrarEstado("");
    try {
        await descargarArchivo(`${endpointArchivos}?accion=exportar_feeds`, "respaldo-feeds.json");
        mostrarEstado("Respaldo de feeds descargado.", "exito");
    } catch (error) {
        mostrarEstado(error.message, "error");
    }
});

document.getElementById("cerrar-sesion-perfil").addEventListener("click", () => {
    panel.close();
    document.getElementById("cerrar-sesion").click();
});
