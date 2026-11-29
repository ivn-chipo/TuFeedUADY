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
        $entradas[] = [
            'titulo'      => (string) ($item->title ?? 'Sin título'),
            'descripcion' => strip_tags((string) ($item->description ?? '')),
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
        $entradas[] = [
            'titulo'      => (string) ($entry->title ?? 'Sin título'),
            'descripcion' => strip_tags((string) ($entry->summary ?? $entry->content ?? '')),
            'enlace'      => $enlace,
            'fecha'       => (string) ($entry->updated ?? $entry->published ?? '')
        ];
    }
}

foreach (array_slice($entradas, 0, 15) as $entrada) {
    $items[] = [
        'titulo'      => mb_substr(trim($entrada['titulo']), 0, 180),
        'descripcion' => mb_substr(trim($entrada['descripcion']), 0, 280),
        'enlace'      => filter_var($entrada['enlace'], FILTER_VALIDATE_URL) ? $entrada['enlace'] : '#',
        'fecha'       => trim($entrada['fecha'])
    ];
}

responderOk(limpiar($items), count($items) . ' noticia(s) cargada(s)');