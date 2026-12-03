# API del servidor (PHP)

Los endpoints viven en [`src/includes/`](../src/includes/) y el frontend los consume por AJAX con `fetch()`. Todas las rutas de este documento son relativas a `src/`, por ejemplo `includes/auth.php`.

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `utilidades.php` | Funciones compartidas: respuestas JSON, sesión, lectura de la entrada, validación y escape XSS. Ningún cliente lo llama directamente. |
| `conexion.php` | Crea la conexión PDO a MySQL. Ningún cliente lo llama directamente. |
| `auth.php` | Registro, login, logout, consulta de sesión y cambio de nickname. |
| `crud_preferencias.php` | Altas, bajas, cambios, consultas y respaldo de los feeds del usuario. |
| `upload_avatar.php` | Subida y descarga de la foto de perfil y exportación de feeds. |
| `fetch_rss.php` | Proxy que descarga un feed RSS/Atom externo y lo devuelve como JSON. |

## Convenciones

### Formato de las respuestas

Todas las respuestas son JSON (`Content-Type: application/json; charset=utf-8`), salvo las dos descargas de archivo de `upload_avatar.php`.

Éxito:

```json
{
  "ok": true,
  "mensaje": "Feed agregado",
  "datos": { "id": 7, "tema": "Arquitectura", "url_rss": "https://…", "creado_en": "2026-12-01 10:15:00" }
}
```

Error:

```json
{
  "ok": false,
  "error": "Datos inválidos",
  "campos": {
    "url_rss": "Debe ser una URL http o https válida de máximo 500 caracteres"
  }
}
```

`campos` solo aparece en los errores de validación e indica qué campo del formulario falló.

### Envío de datos

Los cuerpos `POST` y `PUT` se pueden mandar como **JSON** (`Content-Type: application/json`), que es lo que usa el frontend, o como **formulario** (`application/x-www-form-urlencoded`). La subida de la foto usa `multipart/form-data`.

### Sesión

La sesión se maneja con la cookie de sesión de PHP (`PHPSESSID`), con `HttpOnly` y `SameSite=Lax`. El navegador la manda sola en cada `fetch()` con `credentials: "same-origin"`. **Todos los endpoints piden una sesión activa, salvo registro, login y `fetch_rss.php`.**

### Códigos HTTP

| Código | Significado en esta API |
|---|---|
| `200` | Operación correcta. |
| `201` | Recurso creado (cuenta, feed o foto). |
| `400` | Petición mal formada, por ejemplo JSON inválido. |
| `401` | No hay sesión o las credenciales son incorrectas. |
| `403` | Host de feed no permitido (proxy RSS). |
| `404` | El recurso no existe o no es del usuario, o la `accion` no es válida. |
| `405` | Método HTTP no permitido en esa ruta. |
| `409` | Conflicto: nickname, correo o feed ya registrados. |
| `413` | La imagen pesa más de 2 MB. |
| `415` | El archivo no es una imagen JPG, PNG o WebP. |
| `422` | Datos que no pasan la validación. |
| `500` | Error interno; el detalle solo queda en el log del servidor. |
| `502` | El feed RSS remoto no respondió o no es XML válido. |

## `auth.php`: autenticación y perfil

La operación se elige con el parámetro `accion` en la URL.

| Acción | Método | Parámetros | Sesión |
|---|---|---|---|
| `registro` | `POST` | `nickname`, `correo`, `password`, `campus` | No |
| `login` | `POST` | `usuario` (nickname o correo), `password` | No |
| `actualizar_perfil` | `POST` | `nickname` | Sí |
| `logout` | `POST` | — | — |
| `sesion` | `GET` | — | Sí |

### `POST includes/auth.php?accion=registro`

Crea la cuenta con `sp_registrar_usuario` y deja la sesión iniciada.

```json
{ "nickname": "omar_79", "correo": "omar@example.com", "password": "secreta123", "campus": "CCEI" }
```

Validaciones:

- `nickname`: de 3 a 30 caracteres; solo letras, números, `.`, `-` y `_`.
- `correo`: formato de correo válido, máximo 120 caracteres.
- `password`: de 8 a 72 caracteres (bcrypt solo toma en cuenta los primeros 72 bytes).
- `campus`: clave que exista en la tabla `campus`.

Respuesta `201`: los datos del usuario (ver [Datos del usuario](#datos-del-usuario)). Errores: `422` por validación o campus inexistente, `409` si el nickname o el correo ya están registrados.

### `POST includes/auth.php?accion=login`

```json
{ "usuario": "omar@example.com", "password": "secreta123" }
```

`usuario` acepta el nickname o el correo. Respuesta `200` con los datos del usuario. Con cualquier dato incorrecto responde `401` con el mismo mensaje, "Usuario o contraseña incorrectos", para no revelar si la cuenta existe.

### `POST includes/auth.php?accion=actualizar_perfil`

```json
{ "nickname": "nuevo_nombre" }
```

Cambia el nickname del usuario con sesión activa. Usa las mismas reglas que el registro. Responde `409` si el nickname ya está en uso.

### `POST includes/auth.php?accion=logout`

Vacía la sesión, borra la cookie y destruye la sesión en el servidor. Respuesta: `{ "ok": true, "mensaje": "Sesión cerrada", "datos": null }`.

### `GET includes/auth.php?accion=sesion`

Devuelve el usuario con sesión activa, o `401` si no hay sesión. El frontend lo usa al cargar cada página protegida.

### Datos del usuario

El registro, el login, `actualizar_perfil` y `sesion` responden con este objeto, que sale de la vista `vista_usuarios_campus` y nunca incluye la contraseña:

```json
{
  "ok": true,
  "mensaje": "OK",
  "datos": {
    "id": 1,
    "nickname": "omar_79",
    "correo": "omar@example.com",
    "foto_perfil": "img/uploads/5fb69ae5b0d5bc36d2ad160585d015df.png",
    "campus_clave": "CCEI",
    "campus_nombre": "Campus de Ciencias Exactas e Ingenierías",
    "total_feeds": 3
  }
}
```

## `crud_preferencias.php`: feeds del usuario

Requiere sesión. Cada usuario solo puede ver y modificar sus propios feeds: si pide el id de un feed ajeno, recibe `404` como si no existiera.

| Operación | Método | Parámetros |
|---|---|---|
| Listar todos | `GET` | — |
| Buscar | `GET` | `?q=palabra` (máximo 100 caracteres) |
| Consultar uno | `GET` | `?id=5` |
| Alta | `POST` | `tema`, `url_rss` |
| Restaurar respaldo | `POST` | `?accion=importar_respaldo` y cuerpo `{ "feeds": [...] }` |
| Cambio | `PUT` | `id`, `tema`, `url_rss` |
| Baja | `DELETE` | `id` (en la URL o en el cuerpo) |

Validaciones de `tema` y `url_rss`:

- `tema`: de 1 a 60 caracteres.
- `url_rss`: URL válida de máximo 500 caracteres, **solo con esquema `http` o `https`** (se rechazan `javascript:`, `file:`, etc.).
- La misma URL no puede repetirse para un usuario: responde `409`.

### Listar y buscar

```http
GET includes/crud_preferencias.php?q=salud
```

Usa el procedimiento `sp_buscar_feeds`; busca la palabra en el tema y en la URL.

```json
{
  "ok": true,
  "mensaje": "1 feed(s) encontrado(s)",
  "datos": [
    { "id": 3, "tema": "Medicina y Salud", "url_rss": "https://www.agenciasinc.es/feed/Salud", "creado_en": "2026-12-01 10:15:00" }
  ]
}
```

### Alta, cambio y baja

```http
POST includes/crud_preferencias.php
Content-Type: application/json

{ "tema": "Arquitectura", "url_rss": "https://okdiario.com/cultura/arquitectura/feed" }
```

```http
PUT includes/crud_preferencias.php
Content-Type: application/json

{ "id": 7, "tema": "Arquitectura y diseño", "url_rss": "https://okdiario.com/cultura/arquitectura/feed" }
```

```http
DELETE includes/crud_preferencias.php?id=7
```

El alta responde `201` y el cambio `200`, los dos con el feed resultante. La baja responde `{ "id": 7 }` en `datos`.

### Restaurar un respaldo

```http
POST includes/crud_preferencias.php?accion=importar_respaldo
Content-Type: application/json

{ "feeds": [ { "tema": "Arte y Cultura", "url_rss": "https://theartwolf.com/es/feed/gn" } ] }
```

**Reemplaza todos los feeds del usuario** por los del respaldo. Primero valida cada feed y después borra e inserta todo dentro de una **transacción**: si algo falla, se hace `ROLLBACK` y los feeds anteriores quedan intactos. El archivo que genera `upload_avatar.php?accion=exportar_feeds` tiene este formato.

## `upload_avatar.php`: archivos

Requiere sesión.

| Operación | Método | Parámetros | Respuesta |
|---|---|---|---|
| Subir foto de perfil | `POST` | Campo `avatar` en `multipart/form-data` | JSON |
| Descargar foto de perfil | `GET` | `?accion=descargar_avatar` | Archivo de imagen |
| Exportar feeds | `GET` | `?accion=exportar_feeds` | Archivo `.json` |

### Subir la foto de perfil

```js
const datos = new FormData();
datos.append("avatar", archivo);
await fetch("includes/upload_avatar.php", { method: "POST", body: datos, credentials: "same-origin" });
```

Respuesta `201`:

```json
{ "ok": true, "mensaje": "Foto de perfil actualizada", "datos": { "foto_perfil": "img/uploads/1243690f69c203baa8860266cbaa754c.png" } }
```

La imagen se guarda en `src/img/uploads/` y la foto anterior se borra. Ver las validaciones en [Subida de archivos](#subida-de-archivos).

### Descargas

- `descargar_avatar` manda la foto con `Content-Disposition: attachment; filename="avatar-<nickname>.<ext>"`. Responde `404` si el usuario no tiene foto.
- `exportar_feeds` manda `feeds-<nickname>-<AAAAMMDD>.json`:

```json
{
  "usuario": "omar_79",
  "exportado_en": "2026-12-01T10:20:00-06:00",
  "feeds": [
    { "tema": "Arquitectura", "url_rss": "https://okdiario.com/cultura/arquitectura/feed", "creado_en": "2026-12-01 10:15:00" }
  ]
}
```

## `fetch_rss.php`: proxy de feeds RSS

Por la política de mismo origen (CORS), el navegador no puede leer directamente un feed de otro sitio. Este proxy lo descarga desde el servidor, lo convierte a JSON y lo devuelve al frontend.

```http
GET includes/fetch_rss.php?url=https://www.agenciasinc.es/feed/Salud
```

Funcionamiento:

1. Valida que `url` sea `http` o `https` de máximo 500 caracteres, y rechaza las direcciones IP privadas o reservadas escritas directamente (por ejemplo `http://192.168.0.1/`).
2. Descarga el feed con un tiempo límite de **8 segundos**.
3. Lo interpreta como **RSS 2.0** (`<channel><item>`) o como **Atom** (`<entry>`).
4. Limpia el texto: decodifica entidades, quita `<script>`, `<style>`, `<iframe>`, bloques de código y todas las etiquetas HTML, y normaliza los espacios.
5. Devuelve como máximo **15 noticias**, con la fecha convertida a la hora de Mérida.

```json
{
  "ok": true,
  "mensaje": "15 noticia(s) cargada(s)",
  "datos": [
    {
      "titulo": "Título de la noticia (máx. 180 caracteres)",
      "descripcion": "Resumen en texto plano (máx. 280 caracteres)",
      "contenido": "Texto completo si el feed lo incluye (máx. 12000 caracteres)",
      "enlace": "https://ejemplo.com/noticia",
      "fecha": "01/12/2026 10:15"
    }
  ]
}
```

Errores: `422` si la URL no es válida, `403` si apunta a una IP privada, `502` si el sitio no responde o el contenido no es XML válido.

## Seguridad

### Inyección SQL

- **Todas** las consultas usan consultas preparadas de PDO (`prepare()` + `execute()` con parámetros `:nombre`). Los datos del usuario nunca se concatenan en el SQL.
- `PDO::ATTR_EMULATE_PREPARES = false`: la preparación la hace el servidor MySQL de verdad, no una emulación en PHP.
- Las búsquedas escapan los comodines de `LIKE` (`%`, `_`, `\`) antes de mandarlos a `sp_buscar_feeds`.

### XSS (Cross-Site Scripting)

- **En el servidor:** `auth.php` y `crud_preferencias.php` pasan los textos de sus respuestas por `htmlspecialchars()` (función `limpiar()` de `utilidades.php`). Un tema guardado como `<script>` llega al frontend como `&lt;script&gt;`.
- **En el proxy RSS:** se eliminan `<script>`, `<style>`, `<iframe>` y todas las etiquetas HTML con `strip_tags()`, así que las noticias llegan como texto plano.
- **En el cliente:** el contenido se inserta con `textContent` y `document.createElement()`, nunca como HTML (ver [Lógica del cliente](logica_cliente.md#seguridad-en-el-cliente)).
- Las URLs de feeds solo aceptan `http` y `https`, para impedir enlaces `javascript:`.
- Se manda la cabecera `X-Content-Type-Options: nosniff`.

### Contraseñas y sesiones

- Las contraseñas se guardan con `password_hash()` (bcrypt) y se comprueban con `password_verify()`. Si PHP cambia de algoritmo por defecto, el hash se actualiza solo en el siguiente login (`password_needs_rehash()`).
- El login responde el mismo mensaje para un usuario inexistente que para una contraseña incorrecta.
- `session_regenerate_id(true)` al iniciar sesión o registrarse, contra la fijación de sesión.
- Cookie de sesión con `HttpOnly` (JavaScript no puede leerla) y `SameSite=Lax`, que reduce el riesgo de CSRF desde otros sitios. Con HTTPS se marca además como `Secure`.

### Subida de archivos

- Tamaño máximo de **2 MB** y **4000 px** por lado.
- El tipo se revisa con el **contenido real** del archivo (`finfo`), no con la extensión ni con el tipo que dice el navegador. Solo se aceptan JPG, PNG y WebP, y `getimagesize()` confirma que sea una imagen válida.
- El archivo se guarda con un **nombre aleatorio** (`random_bytes`), nunca con el nombre original.
- `src/img/uploads/.htaccess` impide listar la carpeta y ejecutar scripts (`.php`, `.phtml`, etc.) dentro de ella.
- Al leer la foto se usa `basename()`, para que una ruta manipulada no pueda salir de la carpeta de uploads.

### Manejo de errores y control de acceso

- `display_errors` está desactivado: los errores van al log de Apache y el cliente solo recibe `"Error interno del servidor"`, sin rutas, consultas ni credenciales.
- Las excepciones no atrapadas también se convierten en una respuesta JSON `500`.
- Todas las consultas de feeds y archivos filtran por el `usuario_id` de la sesión, nunca por un id que mande el cliente.
- `requerirMetodo()` rechaza con `405` cualquier método HTTP no previsto.

### Limitaciones conocidas

Son puntos pendientes de reforzar antes de publicar el sistema fuera del entorno escolar:

- **Proxy RSS (SSRF):** solo se bloquean las IP privadas escritas literalmente. Un nombre de host como `localhost`, o un dominio que resuelva a una IP interna, sí pasa la validación. Habría que resolver el DNS y validar la IP resultante antes de descargar.
- **Enlaces de las noticias:** `fetch_rss.php` valida el `enlace` con `FILTER_VALIDATE_URL`, que no restringe el esquema. Un feed malicioso podría mandar un enlace `javascript:`. La vista de impresión sí revisa el protocolo, pero las tarjetas de noticias no. Conviene aceptar solo `http`/`https` en el proxy.
- **CSRF:** no hay tokens anti-CSRF; la protección depende de `SameSite=Lax` y de que los cambios usen `POST`, `PUT` o `DELETE`.
- **Fuerza bruta:** el login no limita el número de intentos.
