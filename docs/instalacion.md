# Guía de instalación y despliegue local

Esta guía explica cómo levantar TuFeedUADY en una computadora propia con XAMPP, desde copiar el proyecto hasta probar el recorrido completo.

## Requisitos

| Componente | Versión o configuración |
|---|---|
| [XAMPP](https://www.apachefriends.org/) (Apache + MySQL/MariaDB + PHP) | PHP **8.1 o superior** |
| Extensiones de PHP | `pdo_mysql`, `mbstring`, `fileinfo`, `openssl` |
| Opciones de `php.ini` | `allow_url_fopen = On` (la necesita el proxy RSS para descargar los feeds) |
| Navegador | Cualquiera moderno con soporte de módulos ES (`<script type="module">`) |
| Conexión a internet | Necesaria para descargar los feeds RSS externos |

En una instalación normal de XAMPP todo lo anterior viene activado. Si algo falla, revisa las líneas `extension=` de `php.ini` desde el botón **Config** de Apache en el panel de XAMPP.

> **Importante:** la aplicación tiene que servirse desde Apache. Si abres los archivos `.html` con doble clic (`file://`) o con Live Server, los endpoints PHP no se ejecutan y el login, el registro y las noticias no funcionan.

## 1. Colocar el proyecto dentro de Apache

Apache sirve los proyectos desde la carpeta `htdocs` de XAMPP:

| Sistema | Carpeta |
|---|---|
| Windows | `C:\xampp\htdocs\` |
| macOS | `/Applications/XAMPP/htdocs/` |
| Linux | `/opt/lampp/htdocs/` |

Clona el repositorio ahí:

```bash
cd C:\xampp\htdocs
git clone https://github.com/ivn-chipo/TuFeedUADY.git
```

El resultado debe ser `C:\xampp\htdocs\TuFeedUADY\` con `index.html`, `src/` y `docs/` dentro.

## 2. Iniciar los servicios

En el panel de control de XAMPP, presiona **Start** en **Apache** y en **MySQL**. Los dos deben quedar en verde.

## 3. Importar la base de datos

El script [`database/schema.sql`](database/schema.sql) crea la base `tufeeduady` con sus tablas, la vista, los procedimientos almacenados, los disparadores y el catálogo de campus.

> **Atención:** el script **borra y vuelve a crear** la base `tufeeduady`. Si ya tenías usuarios de prueba, se pierden.

### Opción A: phpMyAdmin

1. Abre `http://localhost/phpmyadmin`.
2. Entra a la pestaña **Importar**. No hace falta crear ni seleccionar una base antes, el script la crea.
3. En **Archivo a importar** elige `docs/database/schema.sql`.
4. Presiona **Importar**. Debe aparecer el mensaje de importación exitosa y la base `tufeeduady` en el panel izquierdo.

### Opción B: terminal

```bash
# Windows (desde la carpeta del proyecto)
C:\xampp\mysql\bin\mysql.exe -u root < docs\database\schema.sql

# macOS / Linux
mysql -u root -p < docs/database/schema.sql
```

### Comprobar la importación

En phpMyAdmin, abre la pestaña **SQL** de la base `tufeeduady` y ejecuta:

```sql
SELECT * FROM campus;
SHOW FULL TABLES;
```

Deben aparecer los 4 campus (CCEI, CAHAD, CCSE, Otros), las tablas `campus`, `usuarios`, `preferencias_feeds` y `log_auditoria`, y la vista `vista_usuarios_campus`.

## 4. Configurar las credenciales de conexión

Las credenciales se leen en [`src/includes/conexion.php`](../src/includes/conexion.php). Primero se busca una variable de entorno y, si no existe, se usa el valor por defecto de XAMPP:

```php
$host   = getenv('DB_HOST') ?: '127.0.0.1';
$puerto = getenv('DB_PORT') ?: '3306';
$base   = getenv('DB_NAME') ?: 'tufeeduady';
$user   = getenv('DB_USER') ?: 'root';
$pass   = getenv('DB_PASS') ?: '';
```

**Si tu XAMPP usa `root` sin contraseña (lo normal), no tienes que cambiar nada.**

Si tu instalación es distinta, por ejemplo si le pusiste contraseña a `root`, tienes dos opciones:

1. **Recomendada: variables de entorno en Apache.** Agrega al final de `httpd.conf` (botón **Config** de Apache → `httpd.conf`) y reinicia Apache:

   ```apache
   SetEnv DB_USER mi_usuario
   SetEnv DB_PASS mi_contraseña
   ```

   Así las credenciales no quedan dentro del repositorio.

2. **Rápida: editar los valores por defecto** de `conexion.php`, por ejemplo `getenv('DB_PASS') ?: 'mi_contraseña'`. **No subas ese cambio a Git.**

## 5. Abrir la aplicación

Con la carpeta llamada `TuFeedUADY`, abre:

```text
http://localhost/TuFeedUADY/
```

El `index.html` de la raíz redirige a `src/login.html`. Si la carpeta tiene otro nombre, cámbialo en la URL.

## 6. Probar el recorrido completo

1. En el login, entra a **Regístrate**.
2. Escribe un nickname, elige un campus, marca al menos un interés y escribe un correo y una contraseña de 8 caracteres o más.
3. Al registrarte, la sesión se inicia sola y llegas a la página principal con las noticias de tus intereses.
4. Prueba la barra de búsqueda y el selector de feeds; las noticias se filtran mientras escribes.
5. Abre **Mi perfil** para cambiar tu nickname, tus intereses o tu foto, y para descargar o restaurar el respaldo de feeds.
6. Abre **Preferencias de feeds** para agregar, buscar, editar o eliminar URLs RSS propias.
7. Presiona el botón 🖨️ de una noticia para imprimirla.
8. Usa **Cerrar sesión** y vuelve a entrar con tu correo o nickname.

## Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| "No se pudo conectar con el servidor" | Apache apagado o página abierta con `file://` | Inicia Apache y entra por `http://localhost/...` |
| "No se pudo conectar con la base de datos" | MySQL apagado, base sin importar o credenciales distintas | Inicia MySQL, importa `schema.sql` y revisa el paso 4 |
| Las noticias no cargan o salen vacías | Sin internet, `allow_url_fopen` desactivado o el sitio del feed no responde | Revisa tu conexión y `php.ini`; prueba con otro feed |
| Error al subir la foto de perfil | Extensión `fileinfo` desactivada o imagen de más de 2 MB | Activa `extension=fileinfo` en `php.ini` y usa una imagen JPG, PNG o WebP de máximo 2 MB |
| Error al importar `schema.sql` | Versión antigua de MySQL/MariaDB | Usa MySQL 8.0+ o la MariaDB que trae un XAMPP reciente |

Los errores internos de PHP no se muestran en la página, se escriben en el log de Apache (`xampp/apache/logs/error.log`). Ahí está el detalle cuando un endpoint responde "Error interno del servidor".

## Estructura del proyecto

```text
TuFeedUADY/
├── index.html                 Redirige a src/login.html
├── README.md                  Presentación del proyecto
├── assets/team/               Fotos del equipo (usadas en el README)
├── docs/                      Toda la documentación
│   ├── README.md              Índice de la documentación
│   ├── instalacion.md         Esta guía
│   ├── logica_cliente.md      Lógica del frontend (JS)
│   ├── api-endpoints.md       Endpoints PHP y seguridad
│   ├── Entrega1_Resumen/      PDF de la primera entrega
│   └── database/
│       ├── README.md          Modelo de datos y objetos avanzados
│       └── schema.sql         Script de la base de datos
└── src/
    ├── login.html             Inicio de sesión
    ├── registro.html          Registro con campus e intereses
    ├── index.html             HUB de noticias y panel de perfil
    ├── feeds.html             Administración de feeds RSS
    ├── css/                   Estilos de cada página
    ├── js/                    Lógica del cliente (ver logica_cliente.md)
    ├── includes/              Endpoints PHP (ver api-endpoints.md)
    └── img/uploads/           Fotos de perfil subidas (no se versionan)
```
