<?php
// Copy this file to config.php and fill in your private keys before uploading to your server.
// NEVER commit config.php to GitHub!

return [
    'GEMINI_API_KEY' => 'your_gemini_api_key_here',
    'GEMINI_MODEL'   => 'gemini-3.5-flash',
    'BALE_BOT_TOKEN' => 'your_bale_bot_token_here',
    // Optional: set a secret webhook query token (?secret=...)
    'WEBHOOK_SECRET' => 'teacheryar_bale_hook',
    // Optional: your personal workspace ID & PIN so Bale voice notes stay private to you
    'OWNER_WORKSPACE_ID' => 'fadaee-class',
    'OWNER_SYNC_PIN'     => '1234',
];
