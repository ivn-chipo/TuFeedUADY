import {
    aplicarTema,
    guardarPreferenciasLocales,
    obtenerPreferenciasLocales,
    registrarVisitaYEstado
} from "./storage.js";
import { obtenerCatalogoIntereses } from "./catalogo-intereses.js";

function renderizarIntereses(campus, seleccionados = []) {
    const contenedor = document.getElementById("contenedor-checkboxes");
    if (!contenedor) return;

    const catalogo = obtenerCatalogoIntereses();
    const lista = catalogo[campus] || catalogo.Otros;
    contenedor.replaceChildren();

    lista.forEach((item) => {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "intereses[]";
        checkbox.value = item.valor;
        checkbox.dataset.rss = item.rss;
        checkbox.checked = seleccionados.includes(item.valor);

        label.append(checkbox, ` ${item.etiqueta}`);
        contenedor.appendChild(label);
    });
}

function mostrarFeedback(contenedor, texto, esError = false) {
    contenedor.textContent = texto;
    contenedor.style.color = esError ? "#b91c1c" : "#15803d";
}

async function sincronizarPreferenciasBackend(interesesSeleccionados) {
    const mapaRss = new Map();
    Object.values(obtenerCatalogoIntereses()).flat().forEach((item) => {
        if (!mapaRss.has(item.valor)) mapaRss.set(item.valor, item.rss);
    });

    for (const tema of interesesSeleccionados) {
        const respuesta = await fetch("includes/crud_preferencias.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tema, url_rss: mapaRss.get(tema) })
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.ok) {
            throw new Error(resultado.error || "No se pudieron guardar tus intereses.");
        }
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const estadoLocal = obtenerPreferenciasLocales();
    aplicarTema(estadoLocal.tema);

    const form = document.getElementById("formRegistro");
    if (!form) return;

    const nicknameInput = document.getElementById("nickname");
    const correoInput = document.getElementById("correo");
    const passwordInput = document.getElementById("password");
    const mensaje = document.getElementById("mensaje-registro");
    const boton = form.querySelector('button[type="submit"]');
    const radiosCampus = Array.from(form.querySelectorAll('input[name="campus"]'));

    if (estadoLocal.usuario?.nickname && !nicknameInput.value) {
        nicknameInput.value = estadoLocal.usuario.nickname;
    }
    if (estadoLocal.usuario?.correo && !correoInput.value) {
        correoInput.value = estadoLocal.usuario.correo;
    }

    const campusInicial = estadoLocal.campus || radiosCampus.find((radio) => radio.checked)?.value || "CCEI";
    radiosCampus.forEach((radio) => {
        radio.checked = radio.value === campusInicial;
        radio.addEventListener("change", () => {
            if (radio.checked) renderizarIntereses(radio.value);
        });
    });
    renderizarIntereses(campusInicial, estadoLocal.intereses);

    form.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const campus = form.querySelector('input[name="campus"]:checked')?.value || "";
        const intereses = Array.from(
            form.querySelectorAll('input[name="intereses[]"]:checked'),
            (checkbox) => checkbox.value
        );
        if (intereses.length === 0) {
            mostrarFeedback(mensaje, "Selecciona al menos un interés.", true);
            return;
        }

        boton.disabled = true;
        mensaje.textContent = "";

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
                    nickname: nicknameInput.value.trim(),
                    correo: correoInput.value.trim(),
                    password: passwordInput.value,
                    campus
                })
            });
        } catch {
            mostrarFeedback(mensaje, "No se pudo conectar con el servidor. Verifica que PHP y MySQL estén activos.", true);
            boton.disabled = false;
            return;
        }

        let resultado;
        try {
            resultado = await respuesta.json();
        } catch {
            mostrarFeedback(mensaje, "El servidor devolvió una respuesta que no se pudo leer.", true);
            boton.disabled = false;
            return;
        }

        if (!respuesta.ok || !resultado.ok) {
            const erroresCampos = Object.values(resultado.campos || {}).join(". ");
            mostrarFeedback(mensaje, [resultado.error, erroresCampos].filter(Boolean).join(": "), true);
            boton.disabled = false;
            return;
        }

        guardarPreferenciasLocales({
            tema: estadoLocal.tema || "claro",
            campus,
            intereses,
            usuario: { nickname: nicknameInput.value.trim(), correo: correoInput.value.trim(), campus }
        });
        registrarVisitaYEstado(true);

        try {
            await sincronizarPreferenciasBackend(intereses);
        } catch (error) {
            mostrarFeedback(mensaje, `Cuenta creada, pero no se pudieron guardar los intereses en el servidor: ${error.message}`, true);
            return;
        }

        mostrarFeedback(mensaje, "Cuenta creada. Redirigiendo a TuFeedUADY...");
        window.location.href = "index.html";
    });
});
