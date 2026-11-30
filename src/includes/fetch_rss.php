<?php
// Proxy seguro para obtener y parsear feeds RSS/XML en formato JSON.
// GET src/includes/fetch_rss.php?url=https://...

declare(strict_types=1);

require_once __DIR__ . '/conexion.php';

requerirMetodo('GET');

$url = campoTexto($_GET, 'url');
$esquema = strtolower((string) parse_url($url, PHP_URL_SCHEME));
$host = strtolower((string) parse_url($url, PHP_URL_HOST));

if ($url === '' || strlen($url) > 500 || filter_var($url, FILTER_VALIDATE_URL) === false || !in_array($esquema, ['http', 'https'], true)) {
    responderError('URL de feed RSS inválida', 422);
}

if ($host === '' || $host === 'localhost' || filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
    // Permitir dominios públicos; bloquear IPs privadas/locales
    if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
        responderError('Host de feed no permitido', 403);
    }
}

function textoPlanoRSS(string $texto): string
{
    for ($i = 0; $i < 2; $i++) {
        $texto = html_entity_decode($texto, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        // RSS feeds can include copy-button scripts as code blocks, not article text.
        $texto = preg_replace('~<(script|style|noscript|iframe|pre|code)\b[^>]*>.*?</\1\s*>~is', ' ', $texto) ?? $texto;
        // Some feeds flatten their share-button IIFEs into plain text.
        $texto = preg_replace('~\(\s*function\s*\([^)]*\)\s*\{.*?\}\s*\)\s*\(\s*\)\s*;?~is', ' ', $texto) ?? $texto;
        $texto = preg_replace('~</?(?:p|div|li|h[1-6]|blockquote|tr|section|article|br)\b[^>]*>~i', "\n", $texto) ?? $texto;
        $texto = strip_tags($texto);
    }

    $texto = preg_replace('/[ \t]+/u', ' ', $texto) ?? $texto;
    $texto = preg_replace('/ *\R */u', "\n", $texto) ?? $texto;
    $texto = preg_replace('/\n{3,}/', "\n\n", $texto) ?? $texto;

    return trim($texto);
}

function tituloLegibleRSS(string $titulo): string
{
    $titulo = textoPlanoRSS($titulo);
    // Some feeds leave a stray ">" after encoded emphasis tags in titles.
    return preg_replace('/^>\s*/u', '', $titulo) ?? $titulo;
}

function fechaLegibleRSS(string $fecha): string
{
    if (trim($fecha) === '') {
        return '';
    }

    try {
        return (new DateTimeImmutable($fecha))
            ->setTimezone(new DateTimeZone('America/Merida'))
            ->format('d/m/Y H:i');
    } catch (Throwable) {
        return textoPlanoRSS($fecha);
    }
}

$contexto = stream_context_create([
    'http' => [
        'method'  => 'GET',
        'timeout' => 8,
        'header'  => "User-Agent: TuFeedUADY/1.0\r\nAccept: application/rss+xml, application/xml, text/xml\r\n"
    ]
]);

$xmlRaw = @file_get_contents($url, false, $contexto);
if ($xmlRaw === false || trim($xmlRaw) === '') {
    responderError('No se pudo obtener el feed RSS remoto', 502);
}

libxml_use_internal_errors(true);
$xml = simplexml_load_string($xmlRaw);
if ($xml === false) {
    libxml_clear_errors();
    responderError('El contenido remoto no es un XML/RSS válido', 502);
}

$items = [];
$entradas = [];

if (isset($xml->channel->item)) {
    foreach ($xml->channel->item as $item) {
        $descripcion = isset($item->description)
            ? textoPlanoRSS((string) $item->description)
            : '';
        $contenidoNamespace = $item->children('content', true);
        $contenido = isset($contenidoNamespace->encoded)
            ? textoPlanoRSS((string) $contenidoNamespace->encoded)
            : '';
        $contenido = $contenido !== '' ? $contenido : $descripcion;

        $entradas[] = [
            'titulo'      => tituloLegibleRSS((string) ($item->title ?? 'Sin título')),
            'descripcion' => $descripcion !== '' ? $descripcion : mb_substr($contenido, 0, 280),
            'contenido'   => $contenido,
            'enlace'      => (string) ($item->link ?? '#'),
            'fecha'       => (string) ($item->pubDate ?? '')
        ];
    }
} elseif (isset($xml->entry)) {
    foreach ($xml->entry as $entry) {
        $enlace = '#';
        if (isset($entry->link['href'])) {
            $enlace = (string) $entry->link['href'];
        }
        $descripcion = isset($entry->summary)
            ? textoPlanoRSS((string) $entry->summary)
            : '';
        $contenido = isset($entry->content)
            ? textoPlanoRSS((string) $entry->content->asXML())
            : '';
        $contenido = $contenido !== '' ? $contenido : $descripcion;

        $entradas[] = [
            'titulo'      => tituloLegibleRSS((string) ($entry->title ?? 'Sin título')),
            'descripcion' => $descripcion !== '' ? $descripcion : mb_substr($contenido, 0, 280),
            'contenido'   => $contenido,
            'enlace'      => $enlace,
            'fecha'       => (string) ($entry->updated ?? $entry->published ?? '')
        ];
    }
}

foreach (array_slice($entradas, 0, 15) as $entrada) {
    $items[] = [
        'titulo'      => mb_substr($entrada['titulo'], 0, 180),
        'descripcion' => mb_substr($entrada['descripcion'], 0, 280),
        'contenido'   => mb_substr($entrada['contenido'], 0, 12000),
        'enlace'      => filter_var($entrada['enlace'], FILTER_VALIDATE_URL) ? $entrada['enlace'] : '#',
        'fecha'       => fechaLegibleRSS($entrada['fecha'])
    ];
}

responderOk($items, count($items) . ' noticia(s) cargada(s)');