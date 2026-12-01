// src/js/rss_reader.js
import {
    aplicarTema,
    obtenerPreferenciasLocales,
    registrarVisitaYEstado
} from "./storage.js";
import { obtenerCatalogoIntereses } from "./catalogo-intereses.js";

const FEEDS_POR_DEFECTO = [
    { id: "mat-tec", tema: "Matemáticas y Tecnología", url_rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
    { id: "arq", tema: "Arquitectura", url_rss: "https://www.archdaily.com/rss" },
    { id: "salud", tema: "Medicina y Salud", url_rss: "https://www.who.int/rss-feeds/news-english.xml" },
    { id: "arte", tema: "Arte y Cultura", url_rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" }
];
const NOTICIAS_EN_CARRUSEL = 8;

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
        descripcion: item.descripcion || item.contenido?.slice(0, 280) || "Consulta el feed para ver más detalles.",
        contenido: item.contenido || item.descripcion || "",
        enlace: item.enlace || "#",
        fecha: item.fecha || "Reciente"
    }));
}

function eliminarNoticiasDuplicadas(articulos) {
    const clavesVistas = new Set();

    return articulos.filter((articulo) => {
        const claves = [];

        if (articulo.enlace && articulo.enlace !== "#") {
            try {
                const url = new URL(articulo.enlace);
                url.hash = "";
                Array.from(url.searchParams.keys()).forEach((parametro) => {
                    if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i.test(parametro)) {
                        url.searchParams.delete(parametro);
                    }
                });
                url.searchParams.sort();
                claves.push(`url:${url.href.replace(/\/$/, "")}`);
            } catch {
                // Si la URL no es válida, aún se puede comparar por título.
            }
        }

        const titulo = articulo.titulo
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
        if (titulo.length >= 12 && titulo !== "noticia universitaria") {
            claves.push(`titulo:${titulo}`);
        }

        if (claves.some((clave) => clavesVistas.has(clave))) {
            return false;
        }
        claves.forEach((clave) => clavesVistas.add(clave));
        return true;
    });
}

function crearBotonImpresion(art) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton-imprimir-noticia";
    boton.textContent = "🖨️";
    boton.setAttribute("aria-label", `Imprimir noticia: ${art.titulo}`);
    boton.dataset.printTitle = art.titulo;
    boton.dataset.printCategory = art.categoria;
    boton.dataset.printDate = art.fecha;
    boton.dataset.printBody = art.contenido || "";
    boton.dataset.printLink = art.enlace;
    return boton;
}

function renderizarArticulosPrincipales(articulos) {
    const destacada = document.getElementById("noticia-destacada-contenido");
    const listaNoticias = document.getElementById("lista-noticias");
    if (!destacada || !listaNoticias) return;

    if (articulos.length === 0) {
        destacada.replaceChildren();
        const titulo = document.createElement("h2");
        titulo.textContent = "No hay noticias para mostrar";
        const descripcion = document.createElement("p");
        descripcion.textContent = "Intenta con otra palabra clave o selecciona otro feed.";
        destacada.append(titulo, descripcion);

        const vacio = document.createElement("p");
        vacio.className = "estado-noticias";
        vacio.textContent = "No se encontraron noticias con esos filtros.";
        listaNoticias.replaceChildren(vacio);
        return;
    }

    const crearArticulo = (art, idx, destacado = false) => {
        const article = document.createElement("article");
        article.className = destacado ? "noticia-destacada" : "noticia-dinamica";

        const categoria = document.createElement("p");
        categoria.className = "etiqueta-noticia";
        categoria.textContent = art.categoria;

        const titulo = document.createElement("h2");
        titulo.id = destacado ? "titulo-noticia-destacada" : `titulo-noticia-${idx}`;
        titulo.textContent = art.titulo;

        const descripcion = document.createElement("p");
        descripcion.textContent = art.descripcion;

        const meta = document.createElement("p");
        meta.className = "meta-noticia";
        const fecha = document.createElement("time");
        fecha.textContent = art.fecha;
        const separador = document.createTextNode(" · ");
        const enlace = document.createElement("a");
        enlace.href = art.enlace;
        enlace.target = "_blank";
        enlace.rel = "noopener noreferrer";
        enlace.textContent = "Leer noticia completa";
        meta.append(fecha, separador, enlace);
        article.setAttribute("aria-labelledby", titulo.id);
        article.append(categoria, titulo, descripcion, meta, crearBotonImpresion(art));
        return article;
    };

    destacada.replaceChildren(crearArticulo(articulos[0], 0, true));
    const noticiasRestantes = articulos.slice(1 + NOTICIAS_EN_CARRUSEL);
    if (noticiasRestantes.length === 0) {
        const estado = document.createElement("p");
        estado.className = "estado-noticias";
        estado.textContent = "Las noticias restantes se muestran en la destacada o el carrusel.";
        listaNoticias.replaceChildren(estado);
        return;
    }

    listaNoticias.replaceChildren(
        ...noticiasRestantes.map((art, idx) => crearArticulo(art, idx))
    );
}

function configurarImpresionNoticias() {
    const vistaImpresion = document.getElementById("vista-impresion");
    const categoriaImpresion = document.getElementById("impresion-categoria");
    const tituloImpresion = document.getElementById("impresion-titulo");
    const fechaImpresion = document.getElementById("impresion-fecha");
    const cuerpoImpresion = document.getElementById("impresion-cuerpo");
    const fuenteImpresion = document.getElementById("impresion-fuente");
    const enlaceImpresion = document.getElementById("impresion-enlace");
    if (
        !vistaImpresion ||
        !categoriaImpresion ||
        !tituloImpresion ||
        !fechaImpresion ||
        !cuerpoImpresion ||
        !fuenteImpresion ||
        !enlaceImpresion
    ) return;

    document.addEventListener("click", (evento) => {
        if (!(evento.target instanceof Element)) return;
        const boton = evento.target.closest(".boton-imprimir-noticia");
        if (!boton) return;

        categoriaImpresion.textContent = boton.dataset.printCategory || "";
        tituloImpresion.textContent = boton.dataset.printTitle || "";
        fechaImpresion.textContent = boton.dataset.printDate || "";
        cuerpoImpresion.textContent = boton.dataset.printBody ||
            "Este feed no proporciona el cuerpo completo de la noticia. Consulta la fuente original para leer más.";

        try {
            const url = new URL(boton.dataset.printLink || "");
            if (url.protocol === "http:" || url.protocol === "https:") {
                enlaceImpresion.href = url.href;
                enlaceImpresion.textContent = `Fuente original: ${url.href}`;
                fuenteImpresion.hidden = false;
            } else {
                fuenteImpresion.hidden = true;
            }
        } catch {
            fuenteImpresion.hidden = true;
        }

        vistaImpresion.setAttribute("aria-hidden", "false");
        document.body.classList.add("imprimiendo-noticia");
        window.print();
    });

    window.addEventListener("afterprint", () => {
        document.body.classList.remove("imprimiendo-noticia");
        vistaImpresion.setAttribute("aria-hidden", "true");
    });
}

function actualizarCarruselConArticulos(articulos) {
    if (typeof window.setCarruselCards !== "function") return;

    const noticiasCarrusel = articulos.slice(1, 1 + NOTICIAS_EN_CARRUSEL);
    const tarjetas = noticiasCarrusel.map((art) => {
        const contenedor = document.createElement("article");
        contenedor.className = "tarjeta-contenedor";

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
        contenedor.append(a, crearBotonImpresion(art));
        return contenedor;
    });

    window.setCarruselCards(tarjetas);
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
        window.location.href = "registro.html";
        return;
    }

    registrarVisitaYEstado(true);
    configurarImpresionNoticias();
    configurarControlesNavegacion();

    const feeds = await obtenerFeedsUsuario(locales);
    poblarSelectorFeeds(feeds);

    const resultados = await Promise.allSettled(feeds.map((feed) => consultarArticulosFeed(feed)));
    noticiasCargadas = eliminarNoticiasDuplicadas(resultados
        .filter((r) => r.status === "fulfilled")
        .flatMap((r) => r.value));

    renderizarArticulosPrincipales(noticiasCargadas);
    actualizarCarruselConArticulos(noticiasCargadas);
});