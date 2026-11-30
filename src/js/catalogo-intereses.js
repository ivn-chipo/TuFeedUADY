const INTERESES_POR_CAMPUS = {
    CCEI: [
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://www.gaussianos.com/feed/" },
        { valor: "Ingenierías y Desarrollo", etiqueta: "Ingenierías y Desarrollo", rss: "https://www.agenciasinc.es/feed/Tecnologia" },
        { valor: "Ingeniería Química y Procesos", etiqueta: "Ingeniería Química y Procesos", rss: "https://www.rseq.org/feed/" },
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.agenciasinc.es/feed/Ciencia" }
    ],
    CAHAD: [
        { valor: "Arquitectura", etiqueta: "Arquitectura", rss: "https://okdiario.com/cultura/arquitectura/feed" },
        { valor: "Entorno y Hábitat", etiqueta: "Entorno y Hábitat", rss: "https://www.agenciasinc.es/feed/Tierra" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://theartwolf.com/es/feed/gn" }
    ],
    CCSE: [
        { valor: "Medicina y Salud", etiqueta: "Medicina y Salud", rss: "https://www.agenciasinc.es/feed/Salud" },
        { valor: "Enfermería", etiqueta: "Enfermería", rss: "https://diarioenfermero.es/feed/" },
        { valor: "Odontología", etiqueta: "Odontología", rss: "https://gacetadental.com/feed/" }
    ],
    Otros: [
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.agenciasinc.es/feed/Ciencia" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://theartwolf.com/es/feed/gn" },
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://www.gaussianos.com/feed/" }
    ]
};

export function obtenerCatalogoIntereses() {
    return INTERESES_POR_CAMPUS;
}