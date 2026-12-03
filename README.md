# TuFeedUADY

**TuFeedUADY** es un HUB universitario de noticias personalizado para la comunidad de la Universidad Autónoma de Yucatán (UADY). Reúne en una sola página las noticias de los temas que le interesan a cada estudiante, según su campus y sus intereses, a partir de feeds RSS.

## ¿Qué problema resuelve?

La información relevante para un estudiante está repartida en muchos sitios: portales de divulgación científica, revistas especializadas, medios de cultura o de salud. Revisarlos uno por uno lleva tiempo, y la mayoría del contenido no tiene que ver con su carrera.

TuFeedUADY junta esas fuentes en un solo lugar. Al registrarse, el estudiante elige su campus y sus intereses, y el sistema le muestra las noticias más recientes de esas fuentes, ya filtradas y ordenadas.

## ¿Qué puede hacer el usuario?

- **Crear una cuenta** con nickname, correo, contraseña, campus e intereses.
- **Ver sus noticias** en la página principal: una noticia destacada, un carrusel de recientes y el listado completo.
- **Buscar y filtrar** las noticias por palabra clave o por feed, en tiempo real mientras escribe.
- **Administrar sus feeds**: agregar cualquier URL RSS propia, editarla, buscarla o eliminarla.
- **Personalizar su perfil**: cambiar su nickname, sus intereses y su foto.
- **Respaldar sus feeds**: descargarlos en un archivo JSON y restaurarlos después.
- **Imprimir una noticia** en un formato limpio, en blanco y negro y con la URL de la fuente.
- **Cambiar entre modo claro y oscuro**; la preferencia se recuerda en cada visita.

## ¿Cómo funciona?

TuFeedUADY es una aplicación web cliente-servidor:

1. **El navegador** muestra las páginas (HTML5 y CSS3) y, con JavaScript, pide los datos al servidor por AJAX sin recargar la página. Las preferencias visuales se guardan en el propio navegador.
2. **El servidor PHP** valida a cada usuario, guarda y consulta sus feeds en la base de datos y responde siempre en formato JSON. Como el navegador no puede leer directamente feeds de otros sitios, el servidor los descarga, los limpia y los convierte a JSON.
3. **La base de datos MySQL** guarda las cuentas, el campus de cada usuario, sus feeds y una bitácora de auditoría que se llena sola mediante disparadores.

La seguridad se cuidó en cada capa: contraseñas encriptadas, consultas preparadas contra inyección SQL, escape de textos contra XSS y validación del contenido real de los archivos subidos.

## Tecnologías

**HTML5** · **CSS3** · **JavaScript** (ES Modules, sin librerías) · **PHP 8.1+** · **MySQL** · **XAMPP** · **Git/GitHub**

## Inicio rápido

1. Copia el proyecto en la carpeta `htdocs` de XAMPP e inicia **Apache** y **MySQL**.
2. Importa `docs/database/schema.sql` desde phpMyAdmin.
3. Abre `http://localhost/TuFeedUADY/` y regístrate.

Los pasos completos, la configuración de credenciales y la solución de problemas están en la [guía de instalación](docs/instalacion.md).

## Documentación

Toda la documentación técnica está en la carpeta [`docs/`](docs/README.md):

- [Guía de instalación y despliegue local](docs/instalacion.md)
- [Base de datos](docs/database/README.md): modelo entidad-relación, vista, procedimientos almacenados y disparadores
- [Lógica del cliente](docs/logica_cliente.md): almacenamiento, validación y consumo de feeds RSS
- [API del servidor](docs/api-endpoints.md): endpoints PHP y medidas de seguridad

## Integrantes del equipo

| | Integrante |
|:---:|---|
| <img width="120" alt="Ivan Chi" src="assets/team/ivan.png"> | **Ivan Alejandro Chi Polanco** |
| <img width="120" alt="Omar Chim" src="assets/team/omar.png"> | **Omar Sebastian Chim Canche** |
| <img width="120" alt="Gabriel Bolaños" src="assets/team/gabriel.png"> | **Gabriel Bolaños Marín** |
| <img width="120" alt="Braulio Tello" src="assets/team/tello.png"> | **Braulio Tello Mancilla** |
