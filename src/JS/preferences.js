<<<<<<< HEAD
const formRegistro = document.getElementById("formRegistro");
const mensajeRegistro = document.getElementById("mensaje-registro");

formRegistro.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const boton = formRegistro.querySelector('button[type="submit"]');
    boton.disabled = true;
    mensajeRegistro.textContent = "";

    let respuesta;
    try {
        respuesta = await fetch("includes/auth.php?accion=registro", {
            method: "POST",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                nickname: document.getElementById("nickname").value.trim(),
                correo: document.getElementById("correo").value.trim(),
                password: document.getElementById("password").value,
                campus: document.querySelector('input[name="campus"]:checked').value
            })
        });
    } catch {
        mensajeRegistro.textContent = "No se pudo conectar con el servidor. Verifica que PHP y MySQL estén activos.";
        boton.disabled = false;
        return;
    }

    let resultado;
    try {
        resultado = await respuesta.json();
    } catch {
        mensajeRegistro.textContent = "El servidor devolvió una respuesta que no se pudo leer.";
        boton.disabled = false;
        return;
    }

    if (!respuesta.ok || !resultado.ok) {
        const erroresCampos = Object.values(resultado.campos || {}).join(". ");
        mensajeRegistro.textContent = [resultado.error, erroresCampos].filter(Boolean).join(": ");
        boton.disabled = false;
        return;
    }

    window.location.href = "index.html";
});
=======
// src/JS/preferences.js
import {
    aplicarTema,
    guardarPreferenciasLocales,
    obtenerPreferenciasLocales,
    registrarVisitaYEstado
} from "./storage.js";

const INTERESES_POR_CAMPUS = {
    CCEI: [
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Ingenierías y Desarrollo", etiqueta: "Ingenierías y Desarrollo", rss: "https://www.xataka.com/feedburner.xml" },
        { valor: "Ingeniería Química y Procesos", etiqueta: "Ingeniería Química y Procesos", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" }
    ],
    CAHAD: [
        { valor: "Arquitectura", etiqueta: "Arquitectura", rss: "https://www.archdaily.com/rss" },
        { valor: "Entorno y Hábitat", etiqueta: "Entorno y Hábitat", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" }
    ],
    CCSE: [
        { valor: "Medicina y Salud", etiqueta: "Medicina y Salud", rss: "https://www.who.int/rss-feeds/news-english.xml" },
        { valor: "Enfermería", etiqueta: "Enfermería", rss: "https://www.who.int/rss-feeds/news-english.xml" },
        { valor: "Odontología", etiqueta: "Odontología", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" }
    ],
    Otros: [
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" },
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" }
    ]
};

export function obtenerCatalogoIntereses() {
    return INTERESES_POR_CAMPUS;
}

function renderizarIntereses(campus, seleccionados = []) {
    const contenedor = document.getElementById("contenedor-checkboxes");
    if (!contenedor) return;

    const lista = INTERESES_POR_CAMPUS[campus] || INTERESES_POR_CAMPUS.Otros;
    contenedor.innerHTML = "";

    lista.forEach((item) => {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "intereses[]";
        checkbox.value = item.valor;
        checkbox.dataset.rss = item.rss;
        checkbox.checked = seleccionados.includes(item.valor);

        label.appendChild(checkbox);
        label.append(` ${item.etiqueta}`);
        contenedor.appendChild(label);
    });
}

function mostrarFeedback(contenedor, texto, esError = false) {
    if (!contenedor) return;
    contenedor.textContent = texto;
    contenedor.style.color = esError ? "#b91c1c" : "#15803d";
}

function validarFormulario({ nickname, campus, intereses, correo }) {
    if (!nickname) {
        return "Escribe tu usuario o nickname.";
    }
    if (!campus) {
        return "Selecciona un campus UADY.";
    }
    if (!Array.isArray(intereses) || intereses.length === 0) {
        return "Selecciona al menos un interés.";
    }
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
    if (!correo || !emailValido) {
        return "Ingresa un correo electrónico válido.";
    }
    return null;
}

async function sincronizarPreferenciasBackend(interesesSeleccionados) {
    try {
        const respSesion = await fetch("includes/auth.php?accion=sesion", {
            credentials: "same-origin"
        });
        if (!respSesion.ok) return;

        const mapaRss = new Map();
        Object.values(INTERESES_POR_CAMPUS).flat().forEach((item) => {
            if (!mapaRss.has(item.valor)) mapaRss.set(item.valor, item.rss);
        });

        for (const tema of interesesSeleccionados) {
            const urlRss = mapaRss.get(tema) || "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml";
            await fetch("includes/crud_preferencias.php", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tema, url_rss: urlRss })
            });
        }
    } catch {
        // Si no hay sesión activa en PHP aún, los datos quedan guardados en el cliente
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const estadoLocal = obtenerPreferenciasLocales();
    aplicarTema(estadoLocal.tema);

    const form = document.getElementById("formRegistro");
    if (!form) return;

    const nicknameInput = document.getElementById("nickname");
    const correoInput = document.getElementById("correo");
    const radiosCampus = Array.from(form.querySelectorAll('input[name="campus"]'));

    let mensajeEl = document.getElementById("mensaje-validacion");
    if (!mensajeEl) {
        mensajeEl = document.createElement("p");
        mensajeEl.id = "mensaje-validacion";
        mensajeEl.setAttribute("role", "alert");
        form.appendChild(mensajeEl);
    }

    if (estadoLocal.usuario?.nickname && nicknameInput && !nicknameInput.value) {
        nicknameInput.value = estadoLocal.usuario.nickname;
    }
    if (estadoLocal.usuario?.correo && correoInput && !correoInput.value) {
        correoInput.value = estadoLocal.usuario.correo;
    }

    const campusInicial = estadoLocal.campus || radiosCampus.find((r) => r.checked)?.value || "CCEI";
    radiosCampus.forEach((radio) => {
        radio.checked = radio.value === campusInicial;
        radio.addEventListener("change", () => {
            if (radio.checked) {
                renderizarIntereses(radio.value, []);
            }
        });
    });

    renderizarIntereses(campusInicial, estadoLocal.intereses);

    form.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const nickname = nicknameInput ? nicknameInput.value.trim() : "";
        const correo = correoInput ? correoInput.value.trim() : "";
        const campus = form.querySelector('input[name="campus"]:checked')?.value || "";
        const intereses = Array.from(
            form.querySelectorAll('input[name="intereses[]"]:checked'),
            (chk) => chk.value
        );

        const error = validarFormulario({ nickname, campus, intereses, correo });
        if (error) {
            mostrarFeedback(mensajeEl, error, true);
            return;
        }

        guardarPreferenciasLocales({
            tema: estadoLocal.tema || "claro",
            campus,
            intereses,
            usuario: { nickname, correo, campus }
        });
        registrarVisitaYEstado(true);

        await sincronizarPreferenciasBackend(intereses);
        mostrarFeedback(mensajeEl, "Preferencias guardadas. Redirigiendo a TuFeedUADY...", false);
        window.location.href = "index.html";
    });
});
>>>>>>> 52e955d431db4be38c75ab08ec98f8ddb64940e6
