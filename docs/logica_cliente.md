# Lógica del Cliente, Persistencia y Consumo RSS — TuFeedUADY

## 1. Notación del flujo de datos

- **Entidades:**
  - $U$: estado de sesión/perfil (`nickname`, `correo`, `campus`, `tema`, `intereses[]`).
  - $F$: conjunto de feeds seleccionados o guardados $\{(tema_i, url\_rss_i)\}$.
  - $N$: colección de noticias normalizadas $\{(categoria, titulo, descripcion, enlace, fecha)\}$.
- **Flujo de entrada y redirección:**
  $$\text{Carga(index.html)} \rightarrow \text{CheckSesionPHP} \cup \text{CheckLocalPrefs}$$
  $$\text{Si } \neg\text{SesionActiva} \land \neg\text{PrefsConfiguradas} \implies \text{Redirigir}(\text{preferences.html})$$
- **Flujo de preferencias y persistencia:**
  $$\text{Submit(formRegistro)} \rightarrow \text{Validar}(nickname, campus, intereses \neq \emptyset, correo) \rightarrow \text{Guardar}(\text{localStorage}, \text{Cookies}) \rightarrow \text{Sync}(\text{auth.php}, \text{crud\_preferencias.php})$$
- **Flujo de feeds y filtrado en tiempo real:**
  $$\text{ObtenerFeeds}(F) \xrightarrow{\text{fetch()}} \text{fetch\_rss.php}(url\_rss_i) \rightarrow \text{JSON} \rightarrow \text{RenderDOM}(\text{articulos}, \text{carrusel}) \xrightarrow{\text{input / change}} \text{Filtrar}(q, feed)$$

## 2. Almacenamiento en el navegador (`localStorage` y Cookies)

| Mecanismo | Clave / Nombre | Propósito | Persistencia |
| :--- | :--- | :--- | :--- |
| `localStorage` | `tufeeduady_tema` | Tema visual (`claro` / `oscuro`) | Persistente entre sesiones |
| `localStorage` | `tufeeduady_campus` | Campus UADY seleccionado (`CCEI`, `CAHAD`, `CCSE`, `Otros`) | Persistente entre sesiones |
| `localStorage` | `tufeeduady_intereses` | Arreglo serializado en JSON de intereses elegidos | Persistente entre sesiones |
| `localStorage` | `tufeeduady_usuario` | Datos básicos del perfil (`nickname`, `correo`, `campus`) | Persistente entre sesiones |
| Cookie | `tufeeduady_sesion` | Bandera de sesión/preferencias activas (`1` / `0`) | 7 días (`SameSite=Lax; path=/`) |
| Cookie | `tufeeduady_ultima_visita` | Marca de tiempo ISO de la última interacción | 30 días (`SameSite=Lax; path=/`) |

## 3. Estructura JSON esperada del backend y proxy RSS

- **Sesión (`GET src/includes/auth.php?accion=sesion`):**
  ```json
  {
    "ok": true,
    "mensaje": "OK",
    "datos": {
      "id": 1,
      "nickname": "estudiante_uady",
      "correo": "usuario@uady.mx",
      "campus_clave": "CCEI",
      "campus_nombre": "Campus de Ciencias Exactas e Ingenierías",
      "total_feeds": 2
    }
  }
  ```
- **Preferencias de feeds (`GET/POST src/includes/crud_preferencias.php`):**
  ```json
  {
    "ok": true,
    "mensaje": "1 feed(s) encontrado(s)",
    "datos": [
      {
        "id": 1,
        "tema": "Matemáticas y Tecnología",
        "url_rss": "[https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml](https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml)"
      }
    ]
  }
  ```
- **Proxy RSS (`GET src/includes/fetch_rss.php?url=...`):**
  ```json
  {
    "ok": true,
    "mensaje": "15 noticia(s) cargada(s)",
    "datos": [
      {
        "titulo": "Título de la noticia",
        "descripcion": "Resumen breve sin etiquetas HTML",
        "enlace": "[https://ejemplo.com/noticia](https://ejemplo.com/noticia)",
        "fecha": "Sat, 28 Nov 2026 12:00:00 GMT"
      }
    ]
  }
  ```

## 4. Medidas, límites y criterios de aceptación

- **Límite de ítems por feed:** máx. $15$ artículos parseados por petición en `fetch_rss.php` y hasta $8$ tarjetas/artículos visibles en la vista principal para mantener fluidez ($60\text{ fps}$ en el carrusel con `requestAnimationFrame`).
- **Timeout de red en proxy RSS:** $8\text{ s}$ por solicitud remota (`stream_context_create`).
- **Calidad y validación:** $0$ errores en consola del navegador; redirección automática a `preferences.html` cuando no existe sesión ni preferencias configuradas; documentación subida en `docs/logica_cliente.md` antes de abrir el Pull Request.