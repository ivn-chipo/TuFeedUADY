# Documentación de TuFeedUADY

**TuFeedUADY** es un HUB universitario de noticias: un lector de feeds RSS que muestra a cada estudiante de la Universidad Autónoma de Yucatán las noticias de su campus y de sus temas de interés. Cada usuario crea su cuenta, elige su campus e intereses, y la página principal reúne las noticias de todos esos feeds en un solo lugar, con búsqueda, filtros e impresión.

Esta carpeta reúne toda la documentación técnica y funcional del proyecto.

## Índice de contenidos

| Documento | Contenido |
|---|---|
| [Guía de instalación y despliegue local](instalacion.md) | Requisitos, cómo levantar el proyecto con XAMPP, importar la base de datos, configurar las credenciales en `conexion.php`, solución de problemas y estructura de carpetas. |
| [Base de datos](database/README.md) | Modelo entidad-relación, descripción de las tablas, llaves foráneas y explicación de la vista, los procedimientos almacenados y los disparadores. |
| [Script de la base de datos](database/schema.sql) | Script SQL que crea la base `tufeeduady` completa con su catálogo de campus. |
| [Lógica del cliente (JavaScript)](logica_cliente.md) | Módulos del frontend, flujo de navegación, almacenamiento en `localStorage`, cookies y sesión, validación de formularios, consumo AJAX/JSON de los feeds RSS, panel de perfil, impresión, carrusel y tema. |
| [API del servidor (PHP)](api-endpoints.md) | Endpoints de `src/includes/` con métodos, parámetros, respuestas JSON y códigos HTTP; medidas de seguridad contra inyección SQL y XSS y limitaciones conocidas. |
| [Resumen de la Entrega 1](Entrega1_Resumen/Chi_Chim_Bolaños_Tello.pdf) | Documento PDF entregado por el equipo en la primera entrega. |

**Si es tu primera vez con el proyecto**, empieza por la [guía de instalación](instalacion.md).

## Arquitectura general

El sistema sigue una arquitectura cliente-servidor de tres capas:

```mermaid
flowchart LR
    subgraph Navegador
        H["HTML5 + CSS3"]
        J["JavaScript (fetch)"]
        L[("localStorage<br>y cookies")]
    end
    subgraph "Servidor Apache"
        P["Endpoints PHP<br>src/includes/"]
    end
    DB[("MySQL<br>tufeeduady")]
    RSS["Sitios RSS externos"]

    J -- "AJAX + JSON" --> P
    J --- L
    P -- "PDO" --> DB
    P -- "fetch_rss.php" --> RSS
```

1. **Presentación (navegador):** las páginas HTML con su CSS y los módulos JavaScript, que piden datos al servidor por AJAX y dibujan la interfaz. Las preferencias visuales se recuerdan en `localStorage`.
2. **Lógica (servidor):** endpoints PHP que validan, aplican la seguridad y responden en JSON. Uno de ellos funciona como proxy para descargar los feeds RSS externos.
3. **Datos (MySQL):** usuarios, campus, feeds de cada usuario y la bitácora de auditoría.

## Tecnologías utilizadas

| Tecnología | Uso en el proyecto |
|---|---|
| **HTML5** | Estructura semántica de las páginas (`<header>`, `<nav>`, `<main>`, `<article>`, `<dialog>`), formularios con validación nativa y atributos de accesibilidad. |
| **CSS3** | Diseño responsivo con Flexbox y Grid, variables CSS para el tema claro/oscuro, animaciones, `prefers-reduced-motion` y hoja de impresión con `@media print`. |
| **JavaScript (ES Modules)** | Consumo de la API con `fetch` y `async`/`await`, generación dinámica del DOM, filtros en tiempo real, carrusel animado y manejo de `localStorage` y cookies. Sin librerías externas. |
| **PHP 8.1+** | Endpoints en JSON, sesiones, encriptación de contraseñas, subida y descarga de archivos y proxy RSS. |
| **MySQL** | Base relacional con llaves foráneas, una vista, procedimientos almacenados y disparadores. |
| **XAMPP** | Entorno local de desarrollo con Apache, MySQL y PHP. |
| **Git y GitHub** | Control de versiones, issues y pull requests. |

## Integrantes del equipo

| Integrante | Usuario de GitHub |
|---|---|
| Ivan Alejandro Chi Polanco | [@ivn-chipo](https://github.com/ivn-chipo) |
| Omar Sebastian Chim Canche | [@KERMITH79](https://github.com/KERMITH79) |
| Gabriel Bolaños Marín | [@Gabobm6079](https://github.com/Gabobm6079) |
| Braulio Tello Mancilla | [@BraulioTelloMancilla](https://github.com/BraulioTelloMancilla) |

## Cómo mantener esta documentación

1. **Actualiza antes de crear.** Si un cambio afecta a un módulo que ya tiene documento, modifica ese documento en lugar de crear uno nuevo.
2. **Crea archivos solo para módulos sin espacio.** Todo documento nuevo va dentro de `docs/`.
3. **Actualiza este índice** cada vez que agregues, renombres o reorganices un documento, con su enlace relativo y una descripción breve.
4. Si cambias un endpoint, actualiza la [API del servidor](api-endpoints.md); si cambias el esquema, actualiza `schema.sql` y la [documentación de la base de datos](database/README.md).
