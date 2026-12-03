# Base de datos de TuFeedUADY

La base `tufeeduady` guarda las cuentas de usuario, el campus de cada una y los feeds RSS que cada usuario sigue. Todo se crea con el script [`schema.sql`](schema.sql), compatible con MySQL 8.0+ y con la MariaDB de XAMPP.

Para importarla, consulta la [guía de instalación](../instalacion.md#3-importar-la-base-de-datos).

> El script borra y vuelve a crear la base `tufeeduady`. Úsalo solo en desarrollo.

## Modelo entidad-relación

```mermaid
erDiagram
    campus ||--o{ usuarios : "tiene"
    usuarios ||--o{ preferencias_feeds : "guarda"

    campus {
        TINYINT id PK
        VARCHAR clave UK "CCEI, CAHAD, CCSE, Otros"
        VARCHAR nombre
    }

    usuarios {
        INT id PK
        VARCHAR nickname UK
        VARCHAR correo UK
        VARCHAR password_hash "password_hash() de PHP"
        VARCHAR foto_perfil "ruta en src/img/uploads/"
        TINYINT campus_id FK
        DATETIME creado_en
    }

    preferencias_feeds {
        INT id PK
        INT usuario_id FK
        VARCHAR tema
        VARCHAR url_rss "única por usuario"
        DATETIME creado_en
    }

    log_auditoria {
        INT id PK
        VARCHAR tabla
        ENUM accion "INSERT o DELETE"
        INT registro_id
        INT usuario_id
        VARCHAR detalle
        DATETIME fecha
    }
```

Cardinalidades:

- Un **campus** tiene cero o muchos **usuarios**, y cada usuario pertenece a exactamente un campus.
- Un **usuario** guarda cero o muchos **feeds**, y cada feed pertenece a exactamente un usuario.
- `log_auditoria` no se relaciona con las demás tablas, la llenan los disparadores (ver [Disparadores](#disparadores-triggers)).

## Tablas

### `campus`

Catálogo de los campus de la UADY. Se llena al importar el script y la aplicación solo lo lee.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | `TINYINT UNSIGNED` | Llave primaria autoincremental. |
| `clave` | `VARCHAR(10)`, único | Clave corta que envía el formulario de registro: `CCEI`, `CAHAD`, `CCSE` u `Otros`. |
| `nombre` | `VARCHAR(120)` | Nombre completo, por ejemplo "Campus de Ciencias Exactas e Ingenierías". |

### `usuarios`

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | `INT UNSIGNED` | Llave primaria autoincremental. |
| `nickname` | `VARCHAR(30)`, único | Nombre de usuario. Sirve para iniciar sesión. |
| `correo` | `VARCHAR(120)`, único | Correo electrónico. También sirve para iniciar sesión. |
| `password_hash` | `VARCHAR(255)` | Contraseña encriptada con `password_hash()` de PHP. **La contraseña en texto plano nunca se guarda.** |
| `foto_perfil` | `VARCHAR(255)`, opcional | Ruta relativa de la foto, por ejemplo `img/uploads/3f9c….png`. `NULL` si no tiene. |
| `campus_id` | `TINYINT UNSIGNED` | Llave foránea hacia `campus.id`. |
| `creado_en` | `DATETIME` | Fecha de registro, la pone MySQL automáticamente. |

### `preferencias_feeds`

Cada fila es un feed RSS que el usuario sigue. Se crean al registrarse (uno por cada interés elegido), desde el panel **Mi perfil** o desde la página **Preferencias de feeds**.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | `INT UNSIGNED` | Llave primaria autoincremental. |
| `usuario_id` | `INT UNSIGNED` | Llave foránea hacia `usuarios.id`. |
| `tema` | `VARCHAR(60)` | Tema o interés, por ejemplo "Medicina y Salud". Se muestra como categoría de cada noticia. |
| `url_rss` | `VARCHAR(500)` | URL del feed RSS o Atom. |
| `creado_en` | `DATETIME` | Fecha en que se agregó. |

La combinación `(usuario_id, url_rss)` es única: un usuario no puede guardar dos veces el mismo feed, pero dos usuarios distintos sí pueden seguir el mismo.

### `log_auditoria`

Bitácora que llenan los disparadores en cada alta o baja de usuarios y feeds.

| Columna | Tipo | Descripción |
|---|---|---|
| `id` | `INT UNSIGNED` | Llave primaria autoincremental. |
| `tabla` | `VARCHAR(30)` | Tabla afectada: `usuarios` o `preferencias_feeds`. |
| `accion` | `ENUM('INSERT','DELETE')` | Tipo de operación. |
| `registro_id` | `INT UNSIGNED` | Id de la fila afectada. |
| `usuario_id` | `INT UNSIGNED` | Usuario dueño del registro. |
| `detalle` | `VARCHAR(255)` | Descripción legible, por ejemplo "Alta del feed Arquitectura: https://…". |
| `fecha` | `DATETIME` | Momento de la operación. |

## Llaves foráneas

| Restricción | Relación | Al actualizar | Al eliminar |
|---|---|---|---|
| `fk_usuarios_campus` | `usuarios.campus_id` → `campus.id` | `CASCADE` | `RESTRICT` |
| `fk_preferencias_usuario` | `preferencias_feeds.usuario_id` → `usuarios.id` | `CASCADE` | `CASCADE` |

- **`fk_usuarios_campus`** garantiza que cada usuario apunte a un campus que exista. Por `ON DELETE RESTRICT`, MySQL **no deja borrar un campus que todavía tiene usuarios**, así ninguna cuenta se queda sin campus.
- **`fk_preferencias_usuario`** garantiza que cada feed pertenezca a un usuario existente. Por `ON DELETE CASCADE`, **al borrar un usuario se borran automáticamente todos sus feeds**, sin dejar filas huérfanas.
- En las dos, `ON UPDATE CASCADE` propaga el cambio si alguna vez se modifica la llave primaria referenciada.

`log_auditoria` **no tiene llaves foráneas a propósito**: si las tuviera, borrar un usuario borraría o bloquearía también su historial, y la bitácora perdería su propósito.

## Objetos avanzados

### Vista: `vista_usuarios_campus`

Una vista es una consulta guardada con nombre que se usa como si fuera una tabla. Funciona como una "fotografía" (*snapshot*) del estado de los usuarios: une `usuarios` con `campus` y cuenta los feeds de cada uno. MySQL no guarda una copia de los datos, la vuelve a calcular en cada consulta, así que siempre refleja la información actual.

```sql
CREATE VIEW vista_usuarios_campus AS
SELECT u.id, u.nickname, u.correo, u.foto_perfil,
       c.clave  AS campus_clave,
       c.nombre AS campus_nombre,
       COUNT(p.id) AS total_feeds,
       u.creado_en
FROM usuarios u
INNER JOIN campus c ON c.id = u.campus_id
LEFT JOIN preferencias_feeds p ON p.usuario_id = u.id
GROUP BY u.id, u.nickname, u.correo, u.foto_perfil, c.clave, c.nombre, u.creado_en;
```

Por qué se usa:

- **Seguridad:** no incluye la columna `password_hash`. El backend consulta los datos del usuario desde la vista, así el hash nunca puede terminar por error en una respuesta JSON.
- **Simplicidad:** el `JOIN` y el `COUNT` se escriben una sola vez. `auth.php` la usa para devolver la sesión, el login, el registro y la actualización del perfil.
- El `LEFT JOIN` hace que los usuarios sin feeds también aparezcan, con `total_feeds = 0`.

Ejemplo:

```sql
SELECT nickname, campus_nombre, total_feeds FROM vista_usuarios_campus;
```

### Procedimientos almacenados

Un procedimiento almacenado es un bloque de SQL que vive en la base y se ejecuta con `CALL`. Aquí sirven para mantener reglas de negocio dentro de la base de datos.

#### `sp_registrar_usuario`

```sql
CALL sp_registrar_usuario(nickname, correo, password_hash, campus_clave, @nuevo_id);
SELECT @nuevo_id;
```

1. Busca el `id` del campus a partir de su clave (`'CCEI'`, `'CAHAD'`…).
2. Si la clave no existe, detiene la operación con `SIGNAL SQLSTATE '45000'` y el mensaje "El campus indicado no existe". El backend convierte ese error en un mensaje de validación para el usuario.
3. Inserta el usuario y devuelve su nuevo `id` en el parámetro de salida `OUT`.

`auth.php?accion=registro` lo llama. La contraseña llega ya encriptada con `password_hash()`, el procedimiento nunca ve el texto plano.

#### `sp_buscar_feeds`

```sql
CALL sp_buscar_feeds(usuario_id, 'salud');
```

Devuelve los feeds de un usuario cuyo `tema` o `url_rss` contengan la palabra buscada (`LIKE '%palabra%'`), ordenados por tema. Con la palabra vacía o `NULL` devuelve todos los feeds del usuario.

`crud_preferencias.php` lo llama para la consulta y la búsqueda por palabra clave. Antes de mandarla, PHP escapa los comodines `%` y `_` para que se busquen como texto literal.

### Disparadores (triggers)

Un disparador es código que MySQL ejecuta solo cuando ocurre un evento en una tabla. Aquí registran automáticamente cada alta y baja en `log_auditoria`, sin que el código PHP tenga que acordarse de hacerlo.

MySQL permite un solo evento por disparador, por eso hay uno para `INSERT` y otro para `DELETE` en cada tabla:

| Disparador | Se ejecuta | Qué registra |
|---|---|---|
| `tr_auditoria_usuarios_insert` | `AFTER INSERT ON usuarios` | "Registro del usuario *nickname*" |
| `tr_auditoria_usuarios_delete` | `AFTER DELETE ON usuarios` | "Baja del usuario *nickname*" |
| `tr_auditoria_preferencias_insert` | `AFTER INSERT ON preferencias_feeds` | "Alta del feed *tema*: *url*" |
| `tr_auditoria_preferencias_delete` | `AFTER DELETE ON preferencias_feeds` | "Baja del feed *tema*: *url*" |

Ejemplo de cómo funciona uno de ellos:

```sql
CREATE TRIGGER tr_auditoria_preferencias_insert
AFTER INSERT ON preferencias_feeds
FOR EACH ROW
BEGIN
    INSERT INTO log_auditoria (tabla, accion, registro_id, usuario_id, detalle)
    VALUES ('preferencias_feeds', 'INSERT', NEW.id, NEW.usuario_id,
            LEFT(CONCAT('Alta del feed ', NEW.tema, ': ', NEW.url_rss), 255));
END;
```

`NEW` es la fila recién insertada; en los disparadores de `DELETE` se usa `OLD`, la fila que se acaba de borrar.

Para consultar la bitácora:

```sql
SELECT fecha, tabla, accion, detalle FROM log_auditoria ORDER BY fecha DESC;
```

> **Limitación de MySQL:** los disparadores no se ejecutan en los borrados que hace `ON DELETE CASCADE`. Cuando se elimina un usuario, la bitácora registra la baja del usuario, pero no la de cada uno de sus feeds.

## Datos iniciales

El script inserta el catálogo de campus. Las claves coinciden con los valores de los botones de radio de `src/registro.html`:

| Clave | Nombre |
|---|---|
| `CCEI` | Campus de Ciencias Exactas e Ingenierías |
| `CAHAD` | Campus de Arquitectura, Hábitat, Arte y Diseño |
| `CCSE` | Campus de Ciencias de la Salud |
| `Otros` | Otro campus UADY |

Para agregar un campus, añade una fila al `INSERT INTO campus` del script y un botón de radio con la misma clave en `registro.html`. Si quieres que tenga intereses propios, agrégalo también en `src/js/catalogo-intereses.js`.
