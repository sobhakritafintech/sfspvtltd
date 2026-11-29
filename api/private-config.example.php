<?php
// Copy to api/private-config.php locally; on production keep it outside Git and web access.
// Never put credentials in HTML, JavaScript, or source control.
return [
 'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
 'db_port' => (int)(getenv('DB_PORT') ?: 3306),
 'db_name' => getenv('DB_NAME') ?: 'sobhakrita',
 'db_user' => getenv('DB_USER') ?: 'sobhakrita_app',
 'db_password' => getenv('DB_PASSWORD') ?: '',
 'session_secure' => false, // Set true for HTTPS production if environment detection is unavailable
 'bootstrap_token' => getenv('BOOTSTRAP_TOKEN') ?: '',
 'upload_dir' => getenv('UPLOAD_DIR') ?: dirname(__DIR__).'/private-storage'
];
