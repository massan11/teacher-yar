<?php
/**
 * One-click Webhook registration page for Bale Bot (@ostad_fadaee_bot).
 * Open https://yourdomain.com/setup_webhook.php in your browser once after uploading!
 */

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    die('Please copy config.example.php to config.php and fill your tokens first.');
}
$CFG = require $configPath;
$token = $CFG['BALE_BOT_TOKEN'];
$secret = $CFG['WEBHOOK_SECRET'] ?? '';

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$dir = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/\\');
$defaultWebhook = "{$scheme}://{$host}{$dir}/bale_webhook.php" . ($secret ? '?secret=' . urlencode($secret) : '');

$result = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $targetUrl = trim($_POST['webhook_url'] ?? $defaultWebhook);
    $ch = curl_init("https://tapi.bale.ai/bot{$token}/setWebhook");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode(['url' => $targetUrl]),
        CURLOPT_TIMEOUT => 20,
    ]);
    $result = curl_exec($ch);
    curl_close($ch);
}
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>راه‌اندازی وبهوک بله — تیچریار</title>
  <style>
    body { font-family: Tahoma, sans-serif; background: #f6f9fc; padding: 24px; color: #1e293b; }
    .box { max-width: 600px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,.06); }
    input { width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 10px; direction: ltr; box-sizing: border-box; }
    button { background: #0d9488; color: #fff; border: 0; padding: 12px 20px; border-radius: 10px; font-weight: bold; cursor: pointer; margin-top: 12px; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 10px; direction: ltr; overflow-x: auto; }
  </style>
</head>
<body>
  <div class="box">
    <h2>🤖 اتصال دائمی بازوی بله (Webhook)</h2>
    <p>اگر سایت روی <strong>HTTPS</strong> است، کافیست دکمه زیر را بزنید تا بازوی بله به صورت ۲۴ ساعته روی همین سرور فعال شود:</p>
    <form method="post">
      <input name="webhook_url" value="<?= htmlspecialchars($defaultWebhook, ENT_QUOTES, 'UTF-8') ?>" />
      <button type="submit">فعال‌سازی وبهوک بله</button>
    </form>
    <?php if ($result !== null): ?>
      <h3>نتیجه:</h3>
      <pre><?= htmlspecialchars($result, ENT_QUOTES, 'UTF-8') ?></pre>
    <?php endif; ?>
  </div>
</body>
</html>
