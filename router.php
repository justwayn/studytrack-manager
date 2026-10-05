<?php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path === '/api') { require __DIR__ . '/public/api.php'; return true; }
$file = realpath(__DIR__ . '/public' . $path);
if ($path !== '/' && $file && str_starts_with($file, realpath(__DIR__.'/public').DIRECTORY_SEPARATOR) && is_file($file)) { return false; }
if (in_array($path, ['/', '/dashboard', '/planner'])) { require __DIR__ . '/public/index.php'; return true; }
http_response_code(404); echo 'Page not found';
