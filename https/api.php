<?php
/**
 * TeacherYar PHP Backend API (Plesk Shared Hosting compatible)
 * Supports Private Multi-User Sync, ESA AI Lesson/Flashcards/Audio, and Bale Send.
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Sync-Pin');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$CFG = file_exists(__DIR__ . '/config.php') ? (require __DIR__ . '/config.php') : [];
$GEMINI_KEY = $CFG['GEMINI_API_KEY'] ?? '';
$GEMINI_MODEL = $CFG['GEMINI_MODEL'] ?? 'gemini-3.5-flash';
$BALE_TOKEN = $CFG['BALE_BOT_TOKEN'] ?? '';

$DATA_DIR = __DIR__ . '/.htdata';
$WS_DIR = $DATA_DIR . '/workspaces';
if (!is_dir($WS_DIR)) {
    mkdir($WS_DIR, 0750, true);
}

$route = trim($_GET['route'] ?? '', '/');

function json_body(): array {
    $raw = file_get_contents('php://input');
    return json_decode($raw ?: '{}', true) ?: [];
}

function fail(int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(['detail' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}

function ws_file(string $wsDir, string $workspaceId): string {
    $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', strtolower(trim($workspaceId)));
    if (strlen($clean) < 3) {
        fail(400, 'Workspace ID must be at least 3 characters (a-z, 0-9, -, _)');
    }
    return $wsDir . '/' . $clean . '.json';
}

function hash_pin(string $salt, string $pin): string {
    return hash('sha256', $salt . ':' . $pin);
}

function is_owner_request(array $CFG): bool {
    $ownerPin = $CFG['OWNER_SYNC_PIN'] ?? '';
    if ($ownerPin === '') {
        return true;
    }
    $pin = $_SERVER['HTTP_X_SYNC_PIN'] ?? ($_GET['pin'] ?? '');
    return $pin !== '' && hash_equals($ownerPin, $pin);
}

function call_gemini(string $apiKey, string $model, array $parts): array {
    if ($apiKey === '') {
        fail(500, 'Gemini API key is not configured on server.');
    }
    $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . $apiKey],
        CURLOPT_POSTFIELDS => json_encode([
            'contents' => [['parts' => $parts]],
            'generationConfig' => ['responseMimeType' => 'application/json'],
        ]),
        CURLOPT_TIMEOUT => 90,
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code >= 400 || !$res) {
        fail(500, "Gemini error ($code)");
    }
    $decoded = json_decode($res, true);
    $text = trim($decoded['candidates'][0]['content']['parts'][0]['text'] ?? '{}');
    $text = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', $text);
    return json_decode($text, true) ?: [];
}

if ($route === 'status') {
    $baleOk = false;
    $baleUser = '';
    if ($BALE_TOKEN !== '') {
        $ch = curl_init("https://tapi.bale.ai/bot{$BALE_TOKEN}/getMe");
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
        $r = json_decode(curl_exec($ch) ?: '{}', true);
        curl_close($ch);
        if (!empty($r['ok'])) {
            $baleOk = true;
            $baleUser = $r['result']['username'] ?? '';
        }
    }
    echo json_encode([
        'aiConfigured' => $GEMINI_KEY !== '',
        'model' => $GEMINI_MODEL,
        'bale' => ['ok' => $baleOk, 'configured' => $BALE_TOKEN !== '', 'username' => $baleUser],
    ]);
    exit;
}

if ($route === 'sync') {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $wsId = $_GET['workspaceId'] ?? '';
        $pin = $_SERVER['HTTP_X_SYNC_PIN'] ?? '';
        $path = ws_file($WS_DIR, $wsId);
        if (!file_exists($path)) {
            echo json_encode(['ok' => true, 'exists' => false, 'updatedAt' => '', 'data' => null]);
            exit;
        }
        $stored = json_decode(file_get_contents($path), true) ?: [];
        if (!hash_equals($stored['pinHash'] ?? '', hash_pin($stored['salt'] ?? '', $pin))) {
            fail(401, 'Invalid sync PIN');
        }
        echo json_encode([
            'ok' => true,
            'exists' => true,
            'updatedAt' => $stored['updatedAt'] ?? '',
            'data' => $stored['data'] ?? null,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }
    $body = json_body();
    $wsId = $body['workspaceId'] ?? '';
    $pin = trim($body['pin'] ?? '');
    if (strlen($pin) < 4) {
        fail(400, 'Sync PIN must be at least 4 characters');
    }
    $path = ws_file($WS_DIR, $wsId);
    if (file_exists($path)) {
        $stored = json_decode(file_get_contents($path), true) ?: [];
        if (!hash_equals($stored['pinHash'] ?? '', hash_pin($stored['salt'] ?? '', $pin))) {
            fail(401, 'Invalid sync PIN');
        }
        $salt = $stored['salt'];
    } else {
        $salt = bin2hex(random_bytes(8));
    }
    $record = [
        'salt' => $salt,
        'pinHash' => hash_pin($salt, $pin),
        'updatedAt' => $body['updatedAt'] ?? date('c'),
        'data' => $body['data'] ?? [],
    ];
    file_put_contents($path, json_encode($record, JSON_UNESCAPED_UNICODE), LOCK_EX);
    echo json_encode(['ok' => true, 'updatedAt' => $record['updatedAt']]);
    exit;
}

if ($route === 'ai/lesson') {
    $b = json_body();
    $topic = $b['topic'] ?? 'Animals';
    $age = $b['ageGroup'] ?? '5-7';
    $dur = (int)($b['duration'] ?? 45);
    $esa = $b['esaType'] ?? 'straight_arrow';
    $prompt = "Create a fun 1-on-1 kids ESL lesson plan strictly structured by ESA ({$esa}). Topic: {$topic}. Age: {$age}. Duration: {$dur} min. Return strictly valid JSON with keys: title, esaPattern, engage, study, activate, homework (include Persian meanings in parentheses for target vocab).";
    $plan = call_gemini($GEMINI_KEY, $GEMINI_MODEL, [['text' => $prompt]]);
    echo json_encode(['ok' => true, 'plan' => $plan], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($route === 'ai/flashcards') {
    $b = json_body();
    $topic = $b['topic'] ?? 'Animals';
    $count = (int)($b['count'] ?? 8);
    $prompt = "Create {$count} kid-friendly English flashcards for topic '{$topic}'. Return strictly valid JSON: {\"titleFa\":\"...\",\"titleEn\":\"...\",\"emoji\":\"📘\",\"cards\":[{\"word\":\"Apple\",\"meaning\":\"سیب\",\"emoji\":\"🍎\",\"phonetic\":\"/ˈæp.əl/\"}]}";
    $deck = call_gemini($GEMINI_KEY, $GEMINI_MODEL, [['text' => $prompt]]);
    echo json_encode(['ok' => true, 'deck' => $deck], JSON_UNESCAPED_UNICODE);
    exit;
}

require_once __DIR__ . '/report_helper.php';

if ($route === 'ai/analyze-audio') {
    if (empty($_FILES['file']['tmp_name'])) {
        fail(400, 'No audio file uploaded');
    }
    $bytes = file_get_contents($_FILES['file']['tmp_name']);
    $mime = $_FILES['file']['type'] ?: 'audio/ogg';
    $student = trim($_POST['studentName'] ?? '');
    $age = trim($_POST['ageGroup'] ?? '5-12');
    $ctx = trim($_POST['extraContext'] ?? '');
    $sessLabel = trim($_POST['sessionLabel'] ?? '');
    $termName = trim($_POST['termName'] ?? '');
    $hint = ($student ? "Student: {$student}. " : '') . ($sessLabel ? "Session: {$sessLabel}. " : '') . ($termName ? "Term: {$termName}. " : '');
    $prompt = teacher_audio_prompt($hint, $age, $ctx ? "Note: {$ctx}. " : '');
    $analysis = call_gemini($GEMINI_KEY, $GEMINI_MODEL, [
        ['inlineData' => ['mimeType' => $mime, 'data' => base64_encode($bytes)]],
        ['text' => $prompt],
    ]);
    $formatted = format_teacher_report($analysis, $sessLabel, $termName);
    $analysis['formattedReport'] = $formatted;
    $analysis['parentMessageFa'] = $formatted;
    $analysis['homeworkKids'] = trim(($analysis['homeworkMain'] ?? '') . "\n" . ($analysis['homeworkExample'] ?? '') . "\n" . ($analysis['phonicsPractice'] ?? ''));

    $entry = array_merge([
        'id' => 'vh-' . round(microtime(true) * 1000),
        'createdAt' => date('Y-m-d\TH:i:s'),
        'source' => 'webapp',
        'studentName' => $student ?: 'کلاس زبان',
        'filename' => $_FILES['file']['name'] ?? 'audio.ogg',
    ], $analysis);

    if (is_owner_request($CFG)) {
        $vhFile = $DATA_DIR . '/voice_homeworks.json';
        $list = file_exists($vhFile) ? (json_decode(file_get_contents($vhFile), true) ?: []) : [];
        array_unshift($list, $entry);
        file_put_contents($vhFile, json_encode(array_slice($list, 0, 50), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
    }
    echo json_encode(['ok' => true, 'result' => $entry, 'baleSent' => false], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($route === 'voice-homeworks') {
    if (!is_owner_request($CFG)) {
        echo json_encode(['items' => []]);
        exit;
    }
    $vhFile = $DATA_DIR . '/voice_homeworks.json';
    $items = file_exists($vhFile) ? (json_decode(file_get_contents($vhFile), true) ?: []) : [];
    echo json_encode(['items' => $items], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($route === 'bale/chats') {
    if (!is_owner_request($CFG)) {
        echo json_encode(['chats' => []]);
        exit;
    }
    $file = $DATA_DIR . '/bale_chats.json';
    $chats = file_exists($file) ? (json_decode(file_get_contents($file), true) ?: []) : [];
    echo json_encode(['chats' => $chats], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($route === 'bale/send') {
    $b = json_body();
    if ($BALE_TOKEN === '') {
        fail(500, 'Bale token not configured');
    }
    $ch = curl_init("https://tapi.bale.ai/bot{$BALE_TOKEN}/sendMessage");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode(['chat_id' => $b['chatId'] ?? '', 'text' => $b['text'] ?? '']),
        CURLOPT_TIMEOUT => 15,
    ]);
    $res = json_decode(curl_exec($ch) ?: '{}', true);
    curl_close($ch);
    if (empty($res['ok'])) {
        fail(500, $res['description'] ?? 'Bale send failed');
    }
    echo json_encode(['ok' => true]);
    exit;
}

fail(404, 'Unknown API route');
