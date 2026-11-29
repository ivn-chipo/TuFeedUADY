const INTERESES_POR_CAMPUS = {
    CCEI: [
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Ingenierías y Desarrollo", etiqueta: "Ingenierías y Desarrollo", rss: "https://www.xataka.com/feedburner.xml" },
        { valor: "Ingeniería Química y Procesos", etiqueta: "Ingeniería Química y Procesos", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" }
    ],
    CAHAD: [
        { valor: "Arquitectura", etiqueta: "Arquitectura", rss: "https://www.archdaily.com/rss" },
        { valor: "Entorno y Hábitat", etiqueta: "Entorno y Hábitat", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" }
    ],
    CCSE: [
        { valor: "Medicina y Salud", etiqueta: "Medicina y Salud", rss: "https://www.who.int/rss-feeds/news-english.xml" },
        { valor: "Enfermería", etiqueta: "Enfermería", rss: "https://www.who.int/rss-feeds/news-english.xml" },
        { valor: "Odontología", etiqueta: "Odontología", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" }
    ],
    Otros: [
        { valor: "Investigación Científica", etiqueta: "Investigación Científica", rss: "https://www.europapress.es/rss/rss.aspx?ch=00673" },
        { valor: "Arte y Cultura", etiqueta: "Arte y Cultura", rss: "https://feeds.bbci.co.uk/mundo/cultura/rss.xml" },
        { valor: "Matemáticas y Tecnología", etiqueta: "Matemáticas y Tecnología", rss: "https://feeds.bbci.co.uk/mundo/ciencia_y_tecnologia/rss.xml" }
    ]
};

export function obtenerCatalogoIntereses() {
    return INTERESES_POR_CAMPUS;
}
