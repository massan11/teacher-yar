<?php
/**
 * Shared Persian Jalali date + TeacherYar standardized post-class report formatter.
 */

function today_jalali_fa(): string {
    $gy = (int)date('Y');
    $gm = (int)date('n');
    $gd = (int)date('j');
    $g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = ($gm > 2) ? ($gy + 1) : $gy;
    $days = 355666 + (365 * $gy) + intdiv($gy2 + 3, 4) - intdiv($gy2 + 99, 100) + intdiv($gy2 + 399, 400) + $gd + $g_d_m[$gm - 1];
    $days %= 12053;
    $days %= 1461;
    if ($days > 365) {
        $days = ($days - 1) % 365;
    }
    $jm = ($days < 186) ? (1 + intdiv($days, 31)) : (7 + intdiv($days - 186, 30));
    $jd = ($days < 186) ? (1 + ($days % 31)) : (1 + (($days - 186) % 30));
    $months = ['', 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    $persianDigits = strtr((string)$jd, '0123456789', '۰۱۲۳۴۵۶۷۸۹');
    return $persianDigits . ' ' . $months[$jm];
}

function format_teacher_report(array $analysis, string $sessionLabel = '', string $termName = ''): string {
    $sess = trim($sessionLabel ?: ($analysis['sessionLabel'] ?? 'جلسه جدید'));
    $term = trim($termName ?: ($analysis['termName'] ?? 'SM_S'));
    $dateFa = trim($analysis['dateFa'] ?? today_jalali_fa());

    $vocabLines = '';
    if (!empty($analysis['vocabulary']) && is_array($analysis['vocabulary'])) {
        $words = [];
        foreach ($analysis['vocabulary'] as $v) {
            if (!empty($v['word'])) {
                $words[] = trim((string)$v['word']);
            }
        }
        $vocabLines = implode("\n", $words);
    }

    $greetings = trim((string)($analysis['greetingsBlock'] ?? ''));
    $grammar = trim((string)($analysis['grammarBlock'] ?? ''));
    $hwMain = trim((string)($analysis['homeworkMain'] ?? ($analysis['homeworkKids'] ?? '')));
    $hwEx = trim((string)($analysis['homeworkExample'] ?? ''));
    $phonics = trim((string)($analysis['phonicsPractice'] ?? ''));

    $parts = [
        '💫سلام وقت بخیر💫',
        '',
        '📚 خلاصه جلسه:',
        '✅ ' . $sess,
        '',
        '🟥 ترم : ' . $term,
        '',
        'تاریخ: ' . $dateFa,
    ];
    if ($vocabLines !== '') {
        array_push($parts, '', '🟩 Vocabulary:', '', $vocabLines);
    }
    if ($greetings !== '') {
        array_push($parts, '', '🟩 Greetings:', '', $greetings);
    }
    if ($grammar !== '') {
        array_push($parts, '', '🟩 Grammar:', '', $grammar);
    }
    array_push($parts, '', '⭕تکلیف :');
    if ($hwMain !== '') {
        array_push($parts, '', '🌸 ' . $hwMain);
    }
    if ($hwEx !== '') {
        array_push($parts, '', ' ' . $hwEx);
    }
    if ($phonics !== '') {
        array_push($parts, '', '🟩 ' . $phonics);
    }
    array_push($parts, '', '🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸');
    return implode("\n", $parts);
}

function teacher_audio_prompt(string $studentHint = '', string $ageGroup = '5-12', string $extra = ''): string {
    return "You are an expert assistant for an Iranian online English teacher who teaches kids (ages {$ageGroup}) using the ESA (Engage - Study - Activate) teaching methodology. {$studentHint}{$extra}"
        . "Listen carefully to this recorded class audio (English/Persian) and return STRICTLY valid JSON for the teacher's exact post-class report template:\n"
        . '{"sessionLabel":"شماره یا عنوان جلسه به فارسی مثل جلسه دهم","termName":"نام ترم مثل SM_S","summaryFa":"خلاصه کوتاه و گرم کلاس به فارسی","topicsCovered":"موضوعات کار شده","esaNotes":"ارزیابی مراحل ESA به فارسی","vocabulary":[{"word":"Leg","meaning":"پا","emoji":"🦵","phonetic":"/leɡ/"}],"greetingsBlock":"مکالمه کوتاه سلام و احوالپرسی کار شده در کلاس (A: ... / B: ...)","grammarBlock":"جملات نمونه و سوال‌و‌جواب گرامری کار شده در کلاس","mistakesOrFocus":"نکات تمرینی مرحله Study به فارسی","homeworkMain":"دستورالعمل تکلیف مرحله Activate به فارسی","homeworkExample":"۲ تا ۳ خط نمونه انگلیسی برای انجام تکلیف","phonicsPractice":"تمرین فونیکس / صدای حروف به فارسی مثل تمرین *صدای* حروف از حرف Aa تا حرف Ff","parentMessageEn":"Warm concise parent message in English"}';
}
