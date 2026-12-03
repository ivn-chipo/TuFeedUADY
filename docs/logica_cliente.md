# Lógica del cliente (JavaScript)

Este documento explica cómo funciona el frontend: qué hace cada módulo de [`src/js/`](../src/js/), cómo se reparte la información entre `localStorage`, cookies y la sesión del servidor, cómo se validan los formularios y cómo se consumen las noticias RSS por AJAX.

El código usa JavaScript moderno sin librerías externas. Los módulos que comparten funciones se cargan con `<script type="module">` y usan `import`/`export`.

## Módulos y páginas

| Página | Scripts que carga |
|---|---|
| `login.html` | `login.js`, `tema.js` |
| `registro.html` | `registro.js` (módulo), `tema.js` |
| `index.html` | `sesion.js`, `carousel.js`, `rss_reader.js` (módulo), `profile.js` (módulo), `tema.js` |
| `feeds.html` | `feeds.js`, `tema.js` |

| Módulo | Responsabilidad |
|---|---|
| `storage.js` | Lectura y escritura de `localStorage` y cookies del cliente. Lo usan `registro.js`, `rss_reader.js` y `profile.js`. |
| `catalogo-intereses.js` | Catálogo de intereses de cada campus, con la URL RSS de cada uno. |
| `login.js` | Envía las credenciales a `auth.php?accion=login`. |
| `registro.js` | Muestra los intereses según el campus, valida el formulario, crea la cuenta y guarda los intereses como feeds. |
| `sesion.js` | Comprueba la sesión al abrir el HUB, muestra el saludo y cierra sesión. |
| `rss_reader.js` | Obtiene los feeds del usuario, descarga sus noticias, las muestra, las filtra y las prepara para imprimir. |
| `carousel.js` | Animación infinita del carrusel. Expone `setCarruselCards()` para recibir tarjetas nuevas. |
| `profile.js` | Panel **Mi perfil**: nickname, intereses, foto y respaldo de feeds. |
| `feeds.js` | CRUD de feeds en la página **Preferencias de feeds**. |
| `tema.js` | Botón de modo claro/oscuro. |

## Flujo de navegación

```mermaid
flowchart TD
    A["index.html (raíz)"] -->|"meta refresh"| B[login.html]
    B -->|"Regístrate"| C[registro.html]
    B -->|"login correcto"| D["index.html (HUB)"]
    C -->|"registro correcto"| D
    D -->|"Preferencias de feeds"| E[feeds.html]
    D -->|"Cerrar sesión"| B
    E -->|"Cerrar sesión"| B
    D -.->|"sin sesión (401)"| B
    E -.->|"sin sesión (401)"| B
```

Al abrir el HUB se hacen dos comprobaciones:

- `sesion.js` consulta `auth.php?accion=sesion`; si responde `401`, redirige a `login.html`.
- `rss_reader.js` redirige a `registro.html` si **no** hay sesión y **tampoco** hay preferencias locales (campus, intereses o la cookie `tufeeduady_sesion`).

## Almacenamiento híbrido

La información se guarda en tres lugares, según quién la necesita y qué tan sensible es:

| Dónde | Qué guarda | Quién la escribe | Para qué |
|---|---|---|---|
| **Sesión PHP** (cookie `PHPSESSID`) | Id del usuario autenticado | El servidor (`auth.php`) | **Autenticación real.** Es `HttpOnly`: JavaScript no puede leerla ni modificarla. |
| **`localStorage`** | Tema visual, campus, intereses y datos básicos del perfil | El cliente (`storage.js`, `tema.js`) | Recordar preferencias de la interfaz entre visitas sin consultar al servidor. |
| **Cookies del cliente** | Bandera de preferencias y fecha de última visita | El cliente (`storage.js`) | Estado ligero con fecha de caducidad propia. |

### `localStorage`

| Clave | Contenido | Ejemplo |
|---|---|---|
| `tufeeduady-tema` | Tema visual | `"claro"` u `"oscuro"` |
| `tufeeduady_campus` | Clave del campus | `"CCEI"` |
| `tufeeduady_intereses` | Arreglo JSON con los intereses elegidos | `["Arquitectura","Arte y Cultura"]` |
| `tufeeduady_usuario` | Objeto JSON con datos básicos del perfil | `{"nickname":"omar_79","correo":"…","campus":"CCEI","foto_perfil":null}` |

> La clave del tema usa guion (`tufeeduady-tema`) y las demás guion bajo. Así está en el código; si se cambia, hay que hacerlo en `storage.js` y en `tema.js` a la vez.

### Cookies del cliente

| Cookie | Valor | Duración | Atributos |
|---|---|---|---|
| `tufeeduady_sesion` | `"1"` si el usuario ya configuró sus preferencias | 7 días | `path=/; SameSite=Lax` |
| `tufeeduady_ultima_visita` | Fecha ISO de la última visita al HUB | 30 días | `path=/; SameSite=Lax` |

`tufeeduady_sesion` **no autentica a nadie**: es solo una bandera para la interfaz. Cualquier dato protegido se pide al servidor, que valida la sesión PHP.

### Cuándo se escribe cada dato

| Momento | Qué se guarda |
|---|---|
| Registro correcto | `localStorage`: campus, intereses y usuario. Cookies: `tufeeduady_sesion` y `tufeeduady_ultima_visita`. |
| Cada carga del HUB | Se renuevan las dos cookies (`registrarVisitaYEstado()`). |
| Cambios en **Mi perfil** | Se actualizan `tufeeduady_usuario` y `tufeeduady_intereses`. |
| Botón de modo claro/oscuro | `tufeeduady-tema`. |

**Lo que nunca se guarda en el cliente:** la contraseña y el id de sesión. La contraseña solo viaja en el cuerpo del `fetch()` de login o registro.

> **Pendiente:** `storage.js` tiene la función `limpiarEstadoCliente()`, que borra `localStorage` y la cookie `tufeeduady_sesion`, pero hoy ningún flujo la llama. Al cerrar sesión, las preferencias locales siguen en el navegador.

## Validación de formularios

La validación tiene tres capas. Las dos del cliente solo mejoran la experiencia de uso; **la validación que cuenta es la del servidor**, porque las del navegador se pueden saltar.

1. **HTML5:** atributos `required`, `minlength`, `maxlength`, `type="email"` y `type="url"`. El navegador no deja enviar el formulario si no se cumplen.
2. **JavaScript:** reglas que HTML no puede expresar. Se revisan antes de llamar al servidor.
3. **Servidor (PHP):** repite todas las reglas y responde `422` con el objeto `campos`. El cliente muestra ese mensaje.

| Formulario | HTML5 | JavaScript |
|---|---|---|
| Login (`login.html`) | Usuario y contraseña obligatorios | — |
| Registro (`registro.html`) | Nickname de 3 a 30 caracteres, correo válido de máximo 120, contraseña de 8 a 72, campus obligatorio | Al menos **un interés** marcado |
| Feeds (`feeds.html`) | Tema de máximo 60 caracteres, URL válida de máximo 500, búsqueda de máximo 100 | Confirmación antes de eliminar |
| Nickname (Mi perfil) | De 3 a 30 caracteres | — |
| Foto de perfil (Mi perfil) | — | Máximo **2 MB** y tipo `image/jpeg`, `image/png` o `image/webp` |
| Restaurar respaldo (Mi perfil) | — | Extensión `.json`, JSON válido, objeto con arreglo `feeds` y cada feed con `tema` y `url_rss` de tipo texto; confirmación antes de reemplazar |

Mientras una petición está en curso, el botón de envío se desactiva para evitar envíos dobles. Los mensajes de error y de éxito se muestran en un elemento de estado de cada página (`#mensaje-login`, `#mensaje-registro`, `#mensaje`, `#estado-perfil`). El del perfil tiene `role="status"` y `aria-live="polite"` para que los lectores de pantalla lo anuncien.

## Consumo asíncrono (AJAX + JSON)

Toda la comunicación con el servidor usa `fetch()` con `async`/`await` y JSON. Todas las peticiones siguen el mismo patrón:

```js
const respuesta = await fetch("includes/crud_preferencias.php", {
    method: "POST",
    credentials: "same-origin",            // manda la cookie de sesión PHP
    headers: {
        "Accept": "application/json",
        "Content-Type": "application/json"
    },
    body: JSON.stringify({ tema, url_rss })
});
const resultado = await respuesta.json();

if (!respuesta.ok || !resultado.ok) {
    throw new Error(resultado.error || "La solicitud no se pudo completar.");
}
```

Se distinguen tres tipos de falla, cada una con su propio mensaje:

1. **Sin conexión:** `fetch()` lanza una excepción, por ejemplo con Apache apagado.
2. **Respuesta ilegible:** `respuesta.json()` falla porque el servidor no devolvió JSON.
3. **Error de la API:** `ok: false`. Se muestra el texto de `error` y, si hay, los de `campos`.

En `feeds.js`, una respuesta `401` redirige al login. El formato de cada endpoint está en la [API del servidor](api-endpoints.md).

### Carga de noticias RSS

`rss_reader.js` arma el HUB cuando la página termina de cargar (`DOMContentLoaded`):

```mermaid
sequenceDiagram
    participant N as Navegador (rss_reader.js)
    participant C as crud_preferencias.php
    participant P as fetch_rss.php
    participant R as Sitio RSS externo

    N->>C: GET (feeds del usuario)
    C-->>N: JSON con [{ tema, url_rss }]
    par Un fetch por cada feed
        N->>P: GET ?url=url_rss
        P->>R: Descarga el XML (8 s máx.)
        R-->>P: RSS / Atom
        P-->>N: JSON con hasta 15 noticias
    end
    N->>N: Unir, quitar duplicados y renderizar
```

1. **Elegir los feeds.** Pide los feeds guardados a `crud_preferencias.php`. Si no hay sesión o la lista está vacía, usa los intereses de `localStorage` con las URLs de `catalogo-intereses.js`. Si tampoco hay intereses, usa 4 feeds por defecto.
2. **Llenar el selector** `#feeds-guardados` con el tema de cada feed.
3. **Descargar todos los feeds en paralelo** con `Promise.allSettled()`. Las peticiones pasan por el proxy `fetch_rss.php`, porque el navegador no puede leer directamente feeds de otros dominios (CORS). Si un feed falla, los demás se muestran igual.
4. **Quitar duplicados.** Dos noticias son la misma si tienen la misma URL, sin `#fragmento` ni parámetros de rastreo como `utm_*`, `fbclid` o `gclid`, o el mismo título normalizado, sin acentos ni signos.
5. **Repartir las noticias** en tres zonas:

| Zona | Contenedor | Noticias |
|---|---|---|
| Noticia destacada | `#noticia-destacada-contenido` | La primera |
| Carrusel de recientes | `#carrusel-track` (vía `setCarruselCards()`) | De la 2.ª a la 9.ª (hasta 8) |
| Todas las noticias | `#lista-noticias` | Las restantes |

### Filtros en tiempo real

Las noticias ya descargadas se filtran en el navegador, sin volver a pedirlas al servidor:

- **Búsqueda** (`#search-input`, evento `input`): busca el texto en el título, la descripción y la categoría, sin distinguir mayúsculas.
- **Selector de feed** (`#feeds-guardados`, evento `change`): deja solo las noticias de ese tema.
- **Enlaces del pie de página:** al hacer clic en una categoría, la selecciona en el filtro.

Cada cambio vuelve a dibujar las tres zonas. Si no hay coincidencias, se muestra un mensaje y el carrusel se vacía.

### Impresión de noticias

Cada noticia tiene un botón 🖨️. Al presionarlo:

1. Se copian la categoría, el título, la fecha, el contenido completo y el enlace a la sección oculta `#vista-impresion`.
2. Se agrega la clase `imprimiendo-noticia` al `<body>` y se llama a `window.print()`.
3. Las reglas `@media print` de `home.css` ocultan todo excepto esa sección y la presentan en blanco y negro, con tipografía serif y la URL de la fuente visible.
4. Con el evento `afterprint` se quita la clase y la página vuelve a su estado normal.

El enlace a la fuente solo se imprime si es `http` o `https`.

## Panel «Mi perfil»

El botón **Mi perfil** abre el `<dialog id="panel-perfil">` con `showModal()`. Se cierra con el botón ×, con la tecla Esc o haciendo clic fuera del panel. Al abrirse, pide en paralelo la sesión y los feeds del usuario.

| Función | Cómo funciona |
|---|---|
| Cambiar nickname | `POST auth.php?accion=actualizar_perfil`. Actualiza el saludo y `localStorage`. |
| Intereses | Muestra los intereses del campus del usuario. Al guardar, compara con los actuales: hace `DELETE` de los feeds que quitaste y `POST` de los que agregaste. Solo toca los feeds del catálogo; **los feeds personalizados no se borran**. |
| Foto de perfil | Valida tamaño y tipo, la manda con `FormData` a `upload_avatar.php` y muestra la imagen nueva. Si no hay foto, muestra la inicial del nickname. |
| Descargar respaldo | Pide `upload_avatar.php?accion=exportar_feeds`, convierte la respuesta en un `Blob` y fuerza la descarga con un enlace temporal. |
| Restaurar respaldo | Acepta el archivo con el selector o **arrastrándolo** a la zona marcada. Valida la estructura, pide confirmación indicando cuántos feeds se reemplazan y lo manda a `crud_preferencias.php?accion=importar_respaldo`. |
| Cerrar sesión | Cierra el panel y usa el mismo botón de cierre de sesión de la navegación. |

## Página «Preferencias de feeds»

`feeds.js` administra los feeds con el CRUD completo de `crud_preferencias.php`:

- **Alta y cambio** usan el mismo formulario. Al presionar **Editar**, el formulario se llena con el feed y su botón cambia a "Guardar cambios". Con id se manda `PUT`; sin id, `POST`.
- **Búsqueda** por tema o URL con `GET ?q=`; **Mostrar todos** limpia el filtro.
- **Eliminar** pide confirmación y manda `DELETE ?id=`.
- Después de cada operación se vuelve a cargar la lista.

## Carrusel

`carousel.js` da el efecto de desplazamiento infinito:

- Clona las tarjetas hasta llenar el ancho visible y luego añade dos copias más del conjunto. Cuando el desplazamiento pasa la segunda copia, salta hacia atrás sin que se note.
- Avanza 0.5 px por cuadro con `requestAnimationFrame`.
- Se pausa al pasar el cursor o al tocarlo en pantallas táctiles (se reanuda 1.8 s después de soltarlo), y se puede arrastrar con el mouse.
- Se reinicia al cambiar el tamaño de la ventana.
- `setCarruselCards(tarjetas)` reemplaza las tarjetas; `rss_reader.js` la usa cada vez que cambian las noticias o los filtros.

## Tema claro/oscuro

`tema.js` lee `tufeeduady-tema` de `localStorage` y aplica el tema con el atributo `data-theme` en `<html>` (`light` o `dark`). Los botones con `data-theme-toggle` cambian de tema y guardan la elección. El botón actualiza su texto, su `aria-label` y `aria-pressed`. Las páginas que no tienen botón también respetan el tema guardado.

## Seguridad en el cliente

- **Sin HTML dinámico:** las noticias, los feeds y los datos del perfil se insertan con `document.createElement()` y `textContent`, nunca con `innerHTML`. Aunque un feed traiga etiquetas, se muestran como texto y no se ejecutan.
- Los enlaces externos se abren con `target="_blank"` y `rel="noopener noreferrer"`, para que la página abierta no pueda controlar la pestaña de TuFeedUADY.
- La autenticación depende solo de la sesión PHP. Modificar `localStorage` o las cookies del cliente no da acceso a datos de otro usuario.
- Los textos de `auth.php` y `crud_preferencias.php` llegan ya escapados con `htmlspecialchars()`. Como el cliente usa `textContent`, un carácter especial guardado por el usuario se vería escapado (por ejemplo `&amp;` en lugar de `&`).
