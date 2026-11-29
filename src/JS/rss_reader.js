// src/JS/rss_reader.js
import {
    aplicarTema,
    limpiarEstadoCliente,
    obtenerPreferenciasLocales,
    registrarVisitaYEstado
} from "./storage.js";
import { obtenerCatalogoIntereses } from "./preferences.js";

const FEEDS_POR_DEFECTO = [
    { id: "mat-tec", tema: "Matemáticas y Tecnología", url_rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
    { id: "arq", tema: "Arquitectura", url_rss: "https://www.archdaily.com/rss" },
    { id: "salud", tema: "Medicina y Salud", url_rss: "https://www.who.int/rss-feeds/news-english.xml" },
    { id: "arte", tema: "Arte y Cultura", url_rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" }
];

let noticiasCargadas = [];

async function verificarSesionBackend() {
    try {
        const resp = await fetch("includes/auth.php?accion=sesion", {
            credentials: "same-origin"
        });
        if (!resp.ok) return null;
        const json = await resp.json();
        return json.ok ? json.datos : null;
    } catch {
        return null;
    }
}

async function obtenerFeedsUsuario(preferenciasLocales) {
    try {
        const resp = await fetch("includes/crud_preferencias.php", {
            credentials: "same-origin"
        });
        if (resp.ok) {
            const json = await resp.json();
            if (json.ok && Array.isArray(json.datos) && json.datos.length > 0) {
                return json.datos;
            }
        }
    } catch {
        // Fallback a preferencias locales / catálogo del campus
    }

    const catalogo = obtenerCatalogoIntereses();
    const listaCampus = catalogo[preferenciasLocales.campus] || catalogo.Otros;
    const seleccionados = preferenciasLocales.intereses;

    const filtrados = listaCampus
        .filter((item) => seleccionados.length === 0 || seleccionados.includes(item.valor))
        .map((item, idx) => ({
            id: `local-${idx}`,
            tema: item.valor,
            url_rss: item.rss
        }));

    return filtrados.length > 0 ? filtrados : FEEDS_POR_DEFECTO;
}

function poblarSelectorFeeds(feeds) {
    const select = document.getElementById("feeds-guardados");
    if (!select) return;

    select.innerHTML = '<option value="">Todos los feeds seleccionados</option>';
    feeds.forEach((feed) => {
        const option = document.createElement("option");
        option.value = feed.tema;
        option.textContent = feed.tema;
        option.dataset.url = feed.url_rss;
        select.appendChild(option);
    });
}

async function consultarArticulosFeed(feed) {
    const params = new URLSearchParams({ url: feed.url_rss });
    const resp = await fetch(`includes/fetch_rss.php?${params.toString()}`, {
        credentials: "same-origin"
    });
    if (!resp.ok) {
        throw new Error(`Error HTTP ${resp.status} al cargar ${feed.tema}`);
    }
    const json = await resp.json();
    if (!json.ok || !Array.isArray(json.datos)) {
        throw new Error(json.error || `Respuesta inválida para ${feed.tema}`);
    }

    return json.datos.map((item, i) => ({
        id: `${feed.id || feed.tema}-${i}`,
        categoria: feed.tema,
        titulo: item.titulo || "Noticia universitaria",
        descripcion: item.descripcion || "Consulta el feed para ver más detalles.",
        enlace: item.enlace || "#",
        fecha: item.fecha || "Reciente"
    }));
}

function renderizarArticulosPrincipales(articulos) {
    const main = document.querySelector("main");
    const carruselBox = document.getElementById("carrusel-box");
    if (!main || !carruselBox) return;

    main.querySelectorAll("article.noticia-dinamica").forEach((el) => el.remove());

    if (articulos.length === 0) {
        const vacio = document.createElement("article");
        vacio.className = "noticia-dinamica";
        vacio.innerHTML = `
            <span>Aviso</span>
            <h2>No se encontraron noticias con ese filtro</h2>
            <p>Intenta con otra palabra clave o selecciona otro feed guardado.</p>
        `;
        carruselBox.after(vacio);
        return;
    }

    const fragmento = document.createDocumentFragment();
    articulos.slice(0, 8).forEach((art, idx) => {
        const article = document.createElement("article");
        article.className = "noticia-dinamica";
        article.setAttribute("aria-labelledby", `noticia-dyn-${idx}`);

        const span = document.createElement("span");
        span.textContent = art.categoria;

        const h2 = document.createElement("h2");
        h2.id = `noticia-dyn-${idx}`;
        h2.textContent = art.titulo;

        const pDesc = document.createElement("p");
        pDesc.textContent = art.descripcion;

        const pMeta = document.createElement("p");
        const time = document.createElement("time");
        time.textContent = art.fecha;

        const sep = document.createTextNode(" · ");
        const link = document.createElement("a");
        link.href = art.enlace;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Leer noticia completa";

        pMeta.append(time, sep, link);
        article.append(span, h2, pDesc, pMeta);
        fragmento.appendChild(article);
    });

    carruselBox.after(fragmento);
}

function actualizarCarruselConArticulos(articulos) {
    if (typeof window.setCarruselCards !== "function") return;

    const tarjetas = articulos.slice(0, 8).map((art) => {
        const a = document.createElement("a");
        a.className = "tarjeta";
        a.href = art.enlace;
        a.target = "_blank";
        a.rel = "noopener noreferrer";

        const span = document.createElement("span");
        span.textContent = art.categoria;

        const strong = document.createElement("strong");
        strong.textContent = art.titulo;

        const time = document.createElement("time");
        time.textContent = art.fecha;

        a.append(span, strong, time);
        return a;
    });

    if (tarjetas.length > 0) {
        window.setCarruselCards(tarjetas);
    }
}

function aplicarFiltrosEnTiempoReal() {
    const texto = (document.getElementById("search-input")?.value || "").trim().toLowerCase();
    const feedElegido = document.getElementById("feeds-guardados")?.value || "";

    const filtradas = noticiasCargadas.filter((item) => {
        const coincideFeed = !feedElegido || item.categoria.toLowerCase() === feedElegido.toLowerCase();
        const coincideTexto =
            !texto ||
            item.titulo.toLowerCase().includes(texto) ||
            item.descripcion.toLowerCase().includes(texto) ||
            item.categoria.toLowerCase().includes(texto);
        return coincideFeed && coincideTexto;
    });

    renderizarArticulosPrincipales(filtradas);
    actualizarCarruselConArticulos(filtradas);
}

function configurarControlesNavegacion() {
    const inputBusqueda = document.getElementById("search-input");
    const selectFeed = document.getElementById("feeds-guardados");
    const formBusqueda = inputBusqueda?.closest("form");

    inputBusqueda?.addEventListener("input", aplicarFiltrosEnTiempoReal);
    selectFeed?.addEventListener("change", aplicarFiltrosEnTiempoReal);
    formBusqueda?.addEventListener("submit", (e) => {
        e.preventDefault();
        aplicarFiltrosEnTiempoReal();
    });

    const selectPerfil = document.getElementById("lista-usuario");
    const formPerfil = selectPerfil?.closest("form");

    formPerfil?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const accion = selectPerfil?.value || "";

        if (accion === "preferencias" || accion === "anadir" || accion === "quitar" || accion === "nombre") {
            window.location.href = "preferences.html";
        } else if (accion === "apariencia") {
            const actual = obtenerPreferenciasLocales().tema;
            aplicarTema(actual === "oscuro" ? "claro" : "oscuro");
        } else if (accion === "salir" || accion === "logout") {
            try {
                await fetch("includes/auth.php?accion=logout", {
                    method: "POST",
                    credentials: "same-origin"
                });
            } catch {
                // Continuar con limpieza local
            }
            limpiarEstadoCliente();
            window.location.href = "preferences.html";
        }
    });

    document.querySelectorAll("footer a").forEach((enlace) => {
        enlace.addEventListener("click", (e) => {
            const categoria = enlace.textContent.trim();
            if (!categoria || !selectFeed) return;
            e.preventDefault();
            const existeOpcion = Array.from(selectFeed.options).some((opt) => opt.value === categoria);
            if (!existeOpcion) {
                const opt = document.createElement("option");
                opt.value = categoria;
                opt.textContent = categoria;
                selectFeed.appendChild(opt);
            }
            selectFeed.value = categoria;
            aplicarFiltrosEnTiempoReal();
        });
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    const locales = obtenerPreferenciasLocales();
    aplicarTema(locales.tema);

    const usuarioSesion = await verificarSesionBackend();
    const tienePreferenciasLocales = Boolean(locales.campus) || locales.intereses.length > 0 || locales.cookieSesion;

    if (!usuarioSesion && !tienePreferenciasLocales) {
        window.location.href = "preferences.html";
        return;
    }

    registrarVisitaYEstado(true);
    configurarControlesNavegacion();

    const feeds = await obtenerFeedsUsuario(locales);
    poblarSelectorFeeds(feeds);

    const resultados = await Promise.allSettled(feeds.map((feed) => consultarArticulosFeed(feed)));
    noticiasCargadas = resultados
        .filter((r) => r.status === "fulfilled")
        .flatMap((r) => r.value);

    if (noticiasCargadas.length > 0) {
        renderizarArticulosPrincipales(noticiasCargadas);
        actualizarCarruselConArticulos(noticiasCargadas);
    }
});