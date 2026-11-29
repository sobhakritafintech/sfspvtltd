<?php
declare(strict_types=1);

// Dynamically discover banner images so no generated manifest or Node process is required.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') {
    http_response_code(405);
    header('Allow: GET, HEAD');
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

$projectConfig = __DIR__ . '/../public/config/special-days.config.json';
$deployedConfig = __DIR__ . '/../config/special-days.config.json';
$configPath = is_file($deployedConfig) ? $deployedConfig : $projectConfig;
$projectBanners = __DIR__ . '/../public/banners';
$deployedBanners = __DIR__ . '/../banners';
$bannersRoot = is_dir($deployedBanners) ? $deployedBanners : $projectBanners;

if (!is_file($configPath) || !is_dir($bannersRoot)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Banner configuration or directory is unavailable']);
    exit;
}
$config = json_decode((string)file_get_contents($configPath), true);
if (!is_array($config) || !is_array($config['specialDays'] ?? null)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Banner configuration is invalid']);
    exit;
}

$folders = ['updates'];
foreach ($config['specialDays'] as $day) {
    $candidates = array_merge([(string)($day['folder'] ?? $day['slug'] ?? '')], is_array($day['aliases'] ?? null) ? $day['aliases'] : []);
    foreach ($candidates as $folder) {
        $folder = (string)$folder;
        if (preg_match('/^[a-z0-9-]+$/', $folder) && !in_array($folder, $folders, true)) $folders[] = $folder;
    }
}
$allowed = ['webp', 'png', 'jpg', 'jpeg'];
$result = [];
foreach ($folders as $folder) {
    $images = [];
    $directory = $bannersRoot . DIRECTORY_SEPARATOR . $folder;
    if (is_dir($directory)) {
        foreach (new DirectoryIterator($directory) as $entry) {
            if (!$entry->isFile()) continue;
            $extension = strtolower($entry->getExtension());
            if (!in_array($extension, $allowed, true)) continue;
            $filename = $entry->getFilename();
            // DirectoryIterator already guarantees a single path component. Accept normal human filenames
            // (spaces, parentheses and Unicode) while still allowing only approved image extensions.
            if ($filename === '' || $filename[0] === '.' || str_contains($filename, '/') || str_contains($filename, "\\")) continue;
            $images[] = 'banners/' . $folder . '/' . $filename;
        }
    }
    sort($images, SORT_NATURAL | SORT_FLAG_CASE);
    $result[] = ['folder' => $folder, 'images' => $images];
}
$body = json_encode(['generatedAt' => gmdate('c'), 'folders' => $result], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') echo $body;
