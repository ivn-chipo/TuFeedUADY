# Perfil de usuario y noticias RSS en el HUB

## Alcance

Este cambio integra el panel de perfil y el renderizado de noticias RSS en la vista principal `src/index.html`. La vista `src/registro.html` conserva el registro y la selección inicial de campus e intereses. El estilo de impresión queda expresamente pendiente.

## Panel de perfil

El botón **Mi perfil** de la navegación abre el elemento `<dialog id="panel-perfil">`. El panel muestra el nickname, correo, campus y foto de perfil disponibles en la sesión, y permite:

- Actualizar el nickname, respetando la validación de 3 a 30 caracteres alfanuméricos, punto, guion o guion bajo.
- Agregar o quitar intereses del campus del usuario. Los cambios se sincronizan con `crud_preferencias.php`; solo se quitan feeds que correspondan a esos intereses del catálogo, sin borrar feeds RSS personalizados.
- Subir una imagen JPG, PNG o WebP (hasta 2 MB).
- Descargar un respaldo JSON de los feeds guardados.
- Restaurar el respaldo seleccionando o arrastrando el archivo JSON descargado. La restauración reemplaza todos los feeds actuales tras confirmación y valida los datos en una transacción.
- Cerrar sesión usando la misma acción disponible en la navegación.

Las operaciones usan la sesión existente del servidor. Los errores y confirmaciones se muestran en el panel. El nickname se actualiza mediante `POST includes/auth.php?accion=actualizar_perfil`; el endpoint valida el formato y maneja el conflicto por nickname duplicado. El nombre de usuario actualizado se devuelve en los datos de sesión.

Los endpoints existentes `includes/upload_avatar.php` y `includes/crud_preferencias.php` se reutilizan para foto, respaldo e intereses. La importación se procesa mediante `POST includes/crud_preferencias.php?accion=importar_respaldo`, que reemplaza todos los feeds del usuario de forma transaccional.

## Contenedores y flujo RSS

La sección principal usa estos destinos únicos:

- `#noticia-destacada`: artículo destacado, generado con la primera noticia del filtro activo.
- `#carrusel-recientes`: carrusel abastecido con hasta ocho enlaces a las noticias recientes.
- `#feed-general`: sección de listado de noticias; las tarjetas se insertan en `#lista-noticias`.

`src/js/rss_reader.js` obtiene los feeds guardados (o los feeds derivados de preferencias locales), consulta sus artículos y representa título, descripción, categoría, fecha y enlace en el destacado y el listado general. El carrusel se actualiza con los mismos resultados. La búsqueda y el selector de feed vuelven a renderizar las tres áreas usando el filtro elegido. Cuando no hay resultados, se informa en el destacado y el listado, y el carrusel se vacía.

Las tarjetas se construyen mediante APIs DOM y asignación de texto, sin insertar el contenido RSS como HTML. Se reemplazaron los artículos iniciales con IDs duplicados por los contenedores anteriores.

## Archivos involucrados

- `src/index.html`: botón de perfil, diálogo y contenedores de noticias.
- `src/js/profile.js`: carga y edición del perfil, intereses, avatar y respaldo de feeds.
- `src/js/rss_reader.js`: consulta, filtro y renderizado de artículos RSS.
- `src/js/carousel.js`: conserva el carrusel y recibe tarjetas creadas a partir de las noticias.
- `src/css/home.css`: estilos responsivos del panel y las áreas de noticias, siguiendo las variables y componentes existentes.
- `src/includes/auth.php`: endpoint autenticado para actualizar el nickname.
- `docs/database/README.md`: listado del endpoint de actualización del perfil.

## Pendiente

- Reglas `@media print` para ocultar navegación, controles y pie de página, y presentar las noticias en blanco y negro con URLs visibles.
