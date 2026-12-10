<?php
/**
 * TeacherYar 24/7 Bale Bot Webhook Handler (PHP + Gemini 3.5 Flash)
 * Receives recorded class voice/audio notes from Bale, analyzes them with ESA methodology,
 * designs kids' homework & parent message, replies in Bale, and saves to private owner storage.
 */

ignore_user_abort(true);
set_time_limit(120);

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo 'Missing config.php';
    exit;
}
$CFG = require $configPath;

if (!empty($CFG['WEBHOOK_SECRET']) && (($_GET['secret'] ?? '') !== $CFG['WEBHOOK_SECRET'])) {
    http_response_code(403);
    echo 'Forbidden';
    exit;
}

$rawInput = file_get_contents('php://input');
$update = json_decode($rawInput, true);
if (!is_array($update)) {
    echo json_encode(['ok' => true]);
    exit;
}

$msg = $update['message'] ?? ($update['edited_message'] ?? null);
if (!$msg || empty($msg['chat']['id'])) {
    echo json_encode(['ok' => true]);
    exit;
}

$BALE_TOKEN = $CFG['BALE_BOT_TOKEN'];
$GEMINI_KEY = $CFG['GEMINI_API_KEY'];
$GEMINI_MODEL = $CFG['GEMINI_MODEL'] ?? 'gemini-3.5-flash';
$DATA_DIR = __DIR__ . '/.htdata';
if (!is_dir($DATA_DIR)) {
    mkdir($DATA_DIR, 0750, true);
}

function bale_request(string $token, string $method, array $payload = []): array {
    $ch = curl_init("https://tapi.bale.ai/bot{$token}/{$method}");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = curl_exec($ch);
    curl_close($ch);
    return json_decode($res ?: '{}', true) ?: [];
}

function bale_send_text(string $token, $chatId, string $text): void {
    $chunks = str_split($text, 3800);
    foreach ($chunks as $chunk) {
        bale_request($token, 'sendMessage', ['chat_id' => $chatId, 'text' => $chunk]);
    }
}

function bale_download_file(string $token, string $fileId): string {
    $ch = curl_init("https://tapi.bale.ai/bot{$token}/getFile?file_id=" . urlencode($fileId));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20]);
    $info = json_decode(curl_exec($ch) ?: '{}', true);
    curl_close($ch);

    if (empty($info['ok']) || empty($info['result']['file_path'])) {
        throw new RuntimeException('Bale getFile failed');
    }
    $path = $info['result']['file_path'];
    $url = (strpos($path, 'http') === 0) ? $path : "https://tapi.bale.ai/file/bot{$token}/" . ltrim($path, '/');

    $ch2 = curl_init($url);
    curl_setopt_array($ch2, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60]);
    $bytes = curl_exec($ch2);
    $code = curl_getinfo($ch2, CURLINFO_HTTP_CODE);
    curl_close($ch2);

    if ($code >= 400 || $bytes === false) {
        throw new RuntimeException("Failed downloading audio ($code)");
    }
    return $bytes;
}

function call_gemini_json(string $apiKey, string $model, array $parts): array {
    $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
    $body = [
        'contents' => [['parts' => $parts]],
        'generationConfig' => ['responseMimeType' => 'application/json'],
    ];
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'x-goog-api-key: ' . $apiKey,
        ],
        CURLOPT_POSTFIELDS => json_encode($body),
        CURLOPT_TIMEOUT => 90,
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code >= 400 || !$res) {
        throw new RuntimeException("Gemini API error ($code)");
    }
    $decoded = json_decode($res, true);
    $text = trim($decoded['candidates'][0]['content']['parts'][0]['text'] ?? '{}');
    $text = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', $text);
    return json_decode($text, true) ?: [];
}

function save_bale_chat(string $dataDir, array $chat): void {
    $file = $dataDir . '/bale_chats.json';
    $list = file_exists($file) ? (json_decode(file_get_contents($file), true) ?: []) : [];
    $title = trim(($chat['title'] ?? '') ?: (($chat['first_name'] ?? '') . ' ' . ($chat['last_name'] ?? '')));
    if ($title === '') {
        $title = $chat['username'] ?? (string)$chat['id'];
    }
    $list = array_values(array_filter($list, fn($c) => (string)$c['chat_id'] !== (string)$chat['id']));
    array_unshift($list, [
        'chat_id' => $chat['id'],
        'title' => $title,
        'username' => $chat['username'] ?? '',
        'type' => $chat['type'] ?? 'private',
        'lastSeen' => date('Y-m-d\TH:i:s'),
    ]);
    file_put_contents($file, json_encode(array_slice($list, 0, 30), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
}

function save_voice_record(string $dataDir, array $record): void {
    $file = $dataDir . '/voice_homeworks.json';
    $list = file_exists($file) ? (json_decode(file_get_contents($file), true) ?: []) : [];
    $entry = array_merge([
        'id' => 'vh-' . round(microtime(true) * 1000),
        'createdAt' => date('Y-m-d\TH:i:s'),
    ], $record);
    array_unshift($list, $entry);
    file_put_contents($file, json_encode(array_slice($list, 0, 50), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
}

$chat = $msg['chat'];
$chatId = $chat['id'];
save_bale_chat($DATA_DIR, $chat);

// Detect voice / audio / audio document
$audioMeta = null;
if (!empty($msg['voice'])) {
    $audioMeta = [$msg['voice']['file_id'], $msg['voice']['mime_type'] ?? 'audio/ogg', 'voice.ogg'];
} elseif (!empty($msg['audio'])) {
    $audioMeta = [$msg['audio']['file_id'], $msg['audio']['mime_type'] ?? 'audio/mpeg', $msg['audio']['file_name'] ?? 'audio.mp3'];
} elseif (!empty($msg['document'])) {
    $doc = $msg['document'];
    $fname = $doc['file_name'] ?? '';
    $mime = $doc['mime_type'] ?? '';
    if (strpos($mime, 'audio/') === 0 || preg_match('/\.(ogg|oga|mp3|wav|m4a|webm|aac)$/i', $fname)) {
        $audioMeta = [$doc['file_id'], $mime ?: 'audio/ogg', $fname ?: 'audio.ogg'];
    }
}

if ($audioMeta) {
    [$fileId, $mimeType, $filename] = $audioMeta;
    $caption = trim($msg['caption'] ?? '');
    bale_send_text($BALE_TOKEN, $chatId, '🎧 ویس کلاس دریافت شد! هوش مصنوعی در حال گوش دادن و طراحی مشق (روش ESA) و گزارش والدین است...');
    try {
        $bytes = bale_download_file($BALE_TOKEN, $fileId);
        $studentHint = $caption ? "Student name: {$caption}. " : '';
        $prompt = "You are an expert assistant for an Iranian online English teacher who teaches kids using the ESA (Engage - Study - Activate) teaching methodology. {$studentHint}"
            . "Listen carefully to this recorded class audio (English/Persian) and return STRICTLY valid JSON:\n"
            . '{"summaryFa":"خلاصه کوتاه و گرم کلاس به فارسی","topicsCovered":"موضوعات کار شده","esaNotes":"ارزیابی مراحل ESA به فارسی","vocabulary":[{"word":"Lion","meaning":"شیر","emoji":"🦁","phonetic":"/ˈlaɪ.ən/"}],"mistakesOrFocus":"نکات تمرینی مرحله Study به فارسی","homeworkKids":"تکلیف خلاقانه مرحله Activate برای کودک به فارسی همراه مثال انگلیسی","parentMessageFa":"پیام کامل و آماده ارسال برای والدین","parentMessageEn":"Warm concise parent message in English"}';

        $analysis = call_gemini_json($GEMINI_KEY, $GEMINI_MODEL, [
            ['inlineData' => ['mimeType' => $mimeType, 'data' => base64_encode($bytes)]],
            ['text' => $prompt],
        ]);

        save_voice_record($DATA_DIR, array_merge([
            'source' => 'bale',
            'studentName' => $caption ?: ($chat['first_name'] ?? 'شاگرد کلاس'),
            'filename' => $filename,
            'baleChatId' => $chatId,
        ], $analysis));

        $vocabLines = '';
        foreach (($analysis['vocabulary'] ?? []) as $v) {
            $vocabLines .= '• ' . ($v['emoji'] ?? '📘') . ' ' . ($v['word'] ?? '') . ' (' . ($v['meaning'] ?? '') . ")\n";
        }
        $reply = "✅ تحلیل کلاس (روش ESA) انجام شد!\n\n"
            . "📖 خلاصه جلسه:\n" . ($analysis['summaryFa'] ?? '-') . "\n\n"
            . "🧩 موضوعات:\n" . ($analysis['topicsCovered'] ?? '-') . "\n\n"
            . "🎯 ارزیابی مراحل ESA:\n" . ($analysis['esaNotes'] ?? '-') . "\n\n"
            . "🔤 واژگان کلیدی:\n" . ($vocabLines ?: '-') . "\n"
            . "📝 نکات تمرینی (Study):\n" . ($analysis['mistakesOrFocus'] ?? '-') . "\n\n"
            . "🚀 تکلیف خلاقانه (Activate):\n" . ($analysis['homeworkKids'] ?? '-');

        bale_send_text($BALE_TOKEN, $chatId, $reply);
        if (!empty($analysis['parentMessageFa'])) {
            bale_send_text($BALE_TOKEN, $chatId, "📩 پیام آماده برای ارسال به والدین:\n\n" . $analysis['parentMessageFa']);
        }
    } catch (Throwable $e) {
        bale_send_text($BALE_TOKEN, $chatId, '❌ خطا در تحلیل ویس کلاس: ' . $e->getMessage());
    }
    echo json_encode(['ok' => true]);
    exit;
}

$text = trim($msg['text'] ?? '');
if (strpos($text, '/start') === 0 || strpos($text, '/help') === 0) {
    $welcome = "سلام استاد عزیز! به بازوی هوشمند **تیچریار (TeacherYar)** خوش آمدید 🦉🌟\n\n"
        . "🎙️ **ارسال ویس کلاس برای طراحی مشق (روش ESA):**\n"
        . "کافیست بعد از پایان هر کلاس، ویس یا فایل صوتی ضبط‌شده کلاس را همینجا بفرستید (یا فوروارد کنید). می‌توانید در کپشن اسم شاگرد را بنویسید (مثلاً: سارا ۷ ساله).\n\n"
        . "✨ همچنین می‌توانید بنویسید:\n/lesson Animals\nتا یک طرح درس فوری به روش ESA بسازم.";
    bale_send_text($BALE_TOKEN, $chatId, $welcome);
} elseif (strpos($text, '/lesson') === 0) {
    $topic = trim(substr($text, 7)) ?: 'Animals';
    try {
        $prompt = "Create a fun 1-on-1 kids ESL lesson plan using Straight Arrow ESA (Engage -> Study -> Activate) for topic: '{$topic}'. Return strictly valid JSON with keys: title, esaPattern, engage, study, activate, homework.";
        $plan = call_gemini_json($GEMINI_KEY, $GEMINI_MODEL, [['text' => $prompt]]);
        $reply = "📖 " . ($plan['title'] ?? $topic) . "\n\n"
            . "1️⃣ Engage (درگیرسازی):\n" . ($plan['engage'] ?? '') . "\n\n"
            . "2️⃣ Study (آموزش و تمرین):\n" . ($plan['study'] ?? '') . "\n\n"
            . "3️⃣ Activate (بکارگیری آزاد):\n" . ($plan['activate'] ?? '') . "\n\n"
            . "🏠 Homework:\n" . ($plan['homework'] ?? '');
        bale_send_text($BALE_TOKEN, $chatId, $reply);
    } catch (Throwable $e) {
        bale_send_text($BALE_TOKEN, $chatId, '❌ خطا در ساخت طرح درس: ' . $e->getMessage());
    }
}

echo json_encode(['ok' => true]);
