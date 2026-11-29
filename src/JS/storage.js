// src/JS/storage.js
const CLAVES_STORAGE = {
    tema: "tufeeduady-tema",
    campus: "tufeeduady_campus",
    intereses: "tufeeduady_intereses",
    usuario: "tufeeduady_usuario"
};

const COOKIE_SESION = "tufeeduady_sesion";
const COOKIE_ULTIMA_VISITA = "tufeeduady_ultima_visita";

export function establecerCookie(nombre, valor, dias = 7) {
    const fecha = new Date();
    fecha.setTime(fecha.getTime() + dias * 24 * 60 * 60 * 1000);
    const expiracion = `expires=${fecha.toUTCString()}`;
    document.cookie = `${encodeURIComponent(nombre)}=${encodeURIComponent(String(valor))}; ${expiracion}; path=/; SameSite=Lax`;
}

export function obtenerCookie(nombre) {
    const objetivo = `${encodeURIComponent(nombre)}=`;
    const partes = document.cookie ? document.cookie.split("; ") : [];
    for (const parte of partes) {
        if (parte.startsWith(objetivo)) {
            return decodeURIComponent(parte.substring(objetivo.length));
        }
    }
    return null;
}

export function eliminarCookie(nombre) {
    document.cookie = `${encodeURIComponent(nombre)}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax`;
}

export function registrarVisitaYEstado(sesionActiva = true) {
    const ahoraIso = new Date().toISOString();
    establecerCookie(COOKIE_SESION, sesionActiva ? "1" : "0", 7);
    establecerCookie(COOKIE_ULTIMA_VISITA, ahoraIso, 30);
    return { sesionActiva, ultimaVisita: ahoraIso };
}

export function limpiarEstadoCliente() {
    eliminarCookie(COOKIE_SESION);
    Object.values(CLAVES_STORAGE).forEach((clave) => localStorage.removeItem(clave));
}

export function guardarPreferenciasLocales({ tema, campus, intereses = [], usuario = null }) {
    if (tema) {
        localStorage.setItem(CLAVES_STORAGE.tema, tema);
    }
    if (campus) {
        localStorage.setItem(CLAVES_STORAGE.campus, campus);
    }
    localStorage.setItem(CLAVES_STORAGE.intereses, JSON.stringify(Array.isArray(intereses) ? intereses : []));
    if (usuario) {
        localStorage.setItem(CLAVES_STORAGE.usuario, JSON.stringify(usuario));
    }
}

export function obtenerPreferenciasLocales() {
    let intereses = [];
    let usuario = null;
    try {
        intereses = JSON.parse(localStorage.getItem(CLAVES_STORAGE.intereses) || "[]");
        if (!Array.isArray(intereses)) intereses = [];
    } catch {
        intereses = [];
    }
    try {
        const rawUser = localStorage.getItem(CLAVES_STORAGE.usuario);
        usuario = rawUser ? JSON.parse(rawUser) : null;
    } catch {
        usuario = null;
    }

    return {
        tema: localStorage.getItem(CLAVES_STORAGE.tema) || "claro",
        campus: localStorage.getItem(CLAVES_STORAGE.campus) || "",
        intereses,
        usuario,
        cookieSesion: obtenerCookie(COOKIE_SESION) === "1",
        ultimaVisita: obtenerCookie(COOKIE_ULTIMA_VISITA)
    };
}

export function aplicarTema(tema) {
    const modoOscuro = tema === "oscuro";
    document.documentElement.dataset.theme = modoOscuro ? "dark" : "light";
    document.querySelectorAll("[data-theme-toggle]").forEach((boton) => {
        boton.textContent = modoOscuro ? "Modo claro" : "Modo oscuro";
        boton.setAttribute("aria-label", `Cambiar a modo ${modoOscuro ? "claro" : "oscuro"}`);
        boton.setAttribute("aria-pressed", String(modoOscuro));
    });
    localStorage.setItem(CLAVES_STORAGE.tema, modoOscuro ? "oscuro" : "claro");
}