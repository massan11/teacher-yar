"""Gemini AI multimodal service & config loader for TeacherYar."""

import json
import os
import sys
import tempfile
import threading
from datetime import datetime
from pathlib import Path

from google import genai
from google.genai import types

IS_FROZEN = getattr(sys, "frozen", False)
BUNDLE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
BASE_DIR = Path(sys.executable).resolve().parent if IS_FROZEN else Path(__file__).resolve().parent

if IS_FROZEN:
    APP_DATA_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TeacherYar"
else:
    APP_DATA_DIR = BASE_DIR

DATA_DIR = APP_DATA_DIR / "data"
HISTORY_FILE = DATA_DIR / "voice_homeworks.json"
_HISTORY_LOCK = threading.Lock()


def _resolve_env_path() -> Path:
    local_env = BASE_DIR / ".env"
    if local_env.exists():
        return local_env
    return APP_DATA_DIR / ".env"


def load_env():
    """Load key=value pairs from .env if not already set in os.environ."""
    for candidate in [BASE_DIR / ".env", APP_DATA_DIR / ".env"]:
        if not candidate.exists():
            continue
        for raw_line in candidate.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())


def save_credentials(gemini_key: str = "", bale_token: str = ""):
    """Persist Gemini API key and Bale token in local user .env and update runtime env."""
    env_path = _resolve_env_path()
    env_path.parent.mkdir(parents=True, exist_ok=True)

    current = {}
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                current[k.strip()] = v.strip()

    if gemini_key.strip():
        current["GEMINI_API_KEY"] = gemini_key.strip()
        os.environ["GEMINI_API_KEY"] = gemini_key.strip()
    if bale_token.strip():
        current["BALE_BOT_TOKEN"] = bale_token.strip()
        os.environ["BALE_BOT_TOKEN"] = bale_token.strip()
    current.setdefault("GEMINI_MODEL", get_gemini_model())
    current.setdefault("PORT", "8080")

    lines = [f"{k}={v}" for k, v in current.items()]
    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


load_env()


def get_gemini_key() -> str:
    return os.environ.get("GEMINI_API_KEY", "").strip()


def get_bale_token() -> str:
    return os.environ.get("BALE_BOT_TOKEN", "").strip()


def get_gemini_model() -> str:
    return os.environ.get("GEMINI_MODEL", "gemini-3.5-flash").strip() or "gemini-3.5-flash"


def _get_client(override_key: str = "") -> genai.Client:
    key = (override_key or get_gemini_key()).strip()
    if not key:
        raise ValueError("Gemini API key is not configured.")
    return genai.Client(api_key=key)


def _clean_json_response(text: str) -> dict:
    raw = (text or "").strip()
    if raw.startswith("```"):
        lines = raw.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        raw = "\n".join(lines).strip()
    return json.loads(raw)


def today_jalali_str() -> str:
    """Return today's Persian (Jalali) day & month string, e.g. '۲۲ آذر'."""
    today = datetime.now().date()
    gy, gm, gd = today.year, today.month, today.day
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if gm > 2 else gy
    days = (
        355666
        + (365 * gy)
        + ((gy2 + 3) // 4)
        - ((gy2 + 99) // 100)
        + ((gy2 + 399) // 400)
        + gd
        + g_d_m[gm - 1]
    )
    days %= 12053
    days %= 1461
    if days > 365:
        days = (days - 1) % 365
    jm = 1 + (days // 31) if days < 186 else 7 + ((days - 186) // 30)
    jd = 1 + (days % 31) if days < 186 else 1 + ((days - 186) % 30)
    months = ["", "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"]
    persian_digits = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
    return f"{str(jd).translate(persian_digits)} {months[jm]}"


def format_teacher_report(analysis: dict, session_label: str = "", term_name: str = "") -> str:
    """Build the exact standardized parent/group class summary + homework template."""
    sess = (session_label or analysis.get("sessionLabel") or "جلسه جدید").strip()
    term = (term_name or analysis.get("termName") or "SM_S").strip()
    date_fa = (analysis.get("dateFa") or today_jalali_str()).strip()

    vocab_items = analysis.get("vocabulary") or []
    vocab_lines = "\n".join(
        str(v.get("word", "")).strip()
        for v in vocab_items
        if isinstance(v, dict) and v.get("word")
    )
    if not vocab_lines and analysis.get("vocabLines"):
        vocab_lines = str(analysis["vocabLines"]).strip()

    greetings = str(analysis.get("greetingsBlock") or "").strip()
    grammar = str(analysis.get("grammarBlock") or "").strip()
    hw_main = str(analysis.get("homeworkMain") or analysis.get("homeworkKids") or "").strip()
    hw_ex = str(analysis.get("homeworkExample") or "").strip()
    phonics = str(analysis.get("phonicsPractice") or "").strip()

    parts = [
        "💫سلام وقت بخیر💫",
        "",
        "📚 خلاصه جلسه:",
        f"✅ {sess}",
        "",
        f"🟥 ترم : {term}",
        "",
        f"تاریخ: {date_fa}",
    ]
    if vocab_lines:
        parts.extend(["", "🟩 Vocabulary:", "", vocab_lines])
    if greetings:
        parts.extend(["", "🟩 Greetings:", "", greetings])
    if grammar:
        parts.extend(["", "🟩 Grammar:", "", grammar])

    parts.extend(["", "⭕تکلیف :"])
    if hw_main:
        parts.extend(["", f"🌸 {hw_main}"])
    if hw_ex:
        parts.extend(["", f" {hw_ex}"])
    if phonics:
        parts.extend(["", f"🟩 {phonics}"])

    parts.extend(["", "🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸"])
    return "\n".join(parts)


def analyze_class_audio(
    audio_bytes: bytes,
    mime_type: str = "audio/ogg",
    student_name: str = "",
    age_group: str = "5-12",
    extra_context: str = "",
    session_label: str = "",
    term_name: str = "",
    api_key: str = "",
) -> dict:
    """Listen to a recorded online kids English class audio and generate structured ESA template report."""
    client = _get_client(api_key)
    model = get_gemini_model()

    student_hint = f"Student name: {student_name}. " if student_name else ""
    ctx_hint = f"Teacher note: {extra_context}. " if extra_context else ""
    sess_hint = f"Session label: {session_label}. " if session_label else ""
    term_hint = f"Term/Level: {term_name}. " if term_name else ""

    prompt = (
        "You are an expert assistant for an Iranian online English teacher who teaches kids "
        f"(ages {age_group}) using the ESA (Engage - Study - Activate) teaching methodology. "
        f"{student_hint}{sess_hint}{term_hint}{ctx_hint}"
        "Listen carefully to this recorded class audio (which may mix English and Persian). "
        "Extract everything needed to fill the teacher's exact post-class summary & homework template.\n\n"
        "Return STRICTLY valid JSON with these exact keys:\n"
        "{\n"
        '  "sessionLabel": "شماره یا عنوان جلسه به فارسی (مثلاً: جلسه دهم)",\n'
        '  "termName": "نام ترم یا سطح مثل SM_S (اگر در صدا یا یادداشت نبود از سطح شاگرد استفاده کن)",\n'
        '  "summaryFa": "خلاصه کوتاه و گرم کلاس به فارسی (۲ تا ۳ جمله)",\n'
        '  "topicsCovered": "موضوعات کار شده",\n'
        '  "esaNotes": "ارزیابی مراحل ESA (درگیرسازی Engage، آموزش Study و بکارگیری Activate در این جلسه به فارسی)",\n'
        '  "vocabulary": [{"word": "Leg", "meaning": "پا", "emoji": "🦵", "phonetic": "/leɡ/"}],\n'
        '  "greetingsBlock": "مکالمه کوتاه سلام و احوالپرسی کار شده در کلاس (مثلاً:\\nA: Hello\\nB: Hi\\nA: What is your name?\\nB: I am ...)",\n'
        '  "grammarBlock": "جملات نمونه و سوال‌و‌جواب گرامری کار شده در کلاس (به انگلیسی، خطوط خوانا)",\n'
        '  "mistakesOrFocus": "نکات یا تلفظ‌هایی که نیاز به تمرین دارد (به فارسی)",\n'
        '  "homeworkMain": "دستورالعمل تکلیف خلاقانه مرحله Activate برای کودک به فارسی (مثلاً: حالا از هیولاتون مثل نمونه های بالا سوال بپرسید.)",\n'
        '  "homeworkExample": "۲ تا ۳ خط نمونه انگلیسی برای انجام تکلیف (مثلاً:\\nHow many legs have you got?\\nI have got two legs.)",\n'
        '  "phonicsPractice": "تمرین فونیکس / صدای حروف یا مرور صوتی به فارسی (مثلاً: تمرین *صدای* حروف از حرف Aa تا حرف Ff)",\n'
        '  "parentMessageEn": "A warm concise parent update message in English"\n'
        "}\n"
        "Include 4 to 8 key vocabulary items heard in the recording (or matching the lesson topic if audio is brief)."
    )

    uploaded_file = None
    tmp_path = None
    try:
        if len(audio_bytes) > 10 * 1024 * 1024:
            ext = ".ogg" if "ogg" in mime_type else ".mp3" if "mpeg" in mime_type or "mp3" in mime_type else ".wav"
            with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tf:
                tf.write(audio_bytes)
                tmp_path = tf.name
            uploaded_file = client.files.upload(file=tmp_path, config={"mime_type": mime_type})
            audio_part = uploaded_file
        else:
            audio_part = types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)

        resp = client.models.generate_content(
            model=model,
            contents=[audio_part, prompt],
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
        result = _clean_json_response(resp.text)
        formatted = format_teacher_report(result, session_label=session_label, term_name=term_name)
        result["formattedReport"] = formatted
        result["parentMessageFa"] = formatted
        result["homeworkKids"] = "\n".join(
            x for x in [result.get("homeworkMain", ""), result.get("homeworkExample", ""), result.get("phonicsPractice", "")] if x
        )
        return result
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
            except Exception:
                pass
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass


def generate_ai_lesson(
    topic: str,
    age_group: str = "5-7",
    duration: int = 45,
    esa_type: str = "straight_arrow",
    api_key: str = "",
) -> dict:
    """Generate a tailored 1-on-1 online kids ESL lesson plan following the ESA methodology."""
    client = _get_client(api_key)
    pattern_desc = {
        "straight_arrow": "Straight Arrow ESA (Engage -> Study -> Activate)",
        "boomerang": "Boomerang ESA (Engage -> Activate [diagnostic] -> Study -> Activate)",
        "patchwork": "Patchwork ESA (Engage -> Activate -> Study -> Activate flexible kids mini-cycles)",
    }.get(esa_type, "Straight Arrow ESA (Engage -> Study -> Activate)")

    prompt = (
        "Create a fun, practical online 1-on-1 kids ESL lesson plan strictly structured by Jeremy Harmer's "
        f"ESA methodology ({pattern_desc}) for an Iranian English teacher.\n"
        f"Topic: {topic}\nAge group: {age_group} years old\nDuration: {duration} minutes\n\n"
        "Return strictly valid JSON with these exact keys:\n"
        "{\n"
        '  "title": "Lesson title with age, duration and ESA type",\n'
        f'  "esaPattern": "{pattern_desc}",\n'
        '  "engage": "[time] Fun emotional hook, song, mystery box, picture prompt, or TPR game to warm up and get the child excited.",\n'
        '  "study": "[time] Target vocabulary (with Persian meanings in parentheses), pronunciation/phonics focus, simple sentence pattern, and controlled practice/drills.",\n'
        '  "activate": "[time] Communicative free-use activity (role-play, storytelling, mini drawing & speaking, real-life Q&A) where the child uses the language freely.",\n'
        '  "homework": "Creative Activate-stage home task (drawing + short voice message or parent mini-game)."\n'
        "}"
    )
    resp = client.models.generate_content(
        model=get_gemini_model(),
        contents=prompt,
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    return _clean_json_response(resp.text)


def generate_ai_flashcards(topic: str, count: int = 8, api_key: str = "") -> dict:
    """Generate a ready-to-use kids flashcard deck for any topic."""
    client = _get_client(api_key)
    prompt = (
        f"Create {count} kid-friendly English flashcards for the topic: '{topic}'.\n"
        "Return strictly valid JSON:\n"
        "{\n"
        '  "titleFa": "عنوان فارسی دسته (همراه با نام انگلیسی)",\n'
        '  "titleEn": "English Deck Title",\n'
        '  "emoji": "📘",\n'
        '  "cards": [{"word": "Apple", "meaning": "سیب", "emoji": "🍎", "phonetic": "/ˈæp.əl/"}]\n'
        "}"
    )
    resp = client.models.generate_content(
        model=get_gemini_model(),
        contents=prompt,
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )
    return _clean_json_response(resp.text)


def save_voice_homework_record(record: dict) -> dict:
    """Append an analyzed class voice session to local JSON storage."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    entry = {
        "id": f"vh-{int(datetime.now().timestamp() * 1000)}",
        "createdAt": datetime.now().isoformat(timespec="seconds"),
        **record,
    }
    with _HISTORY_LOCK:
        items = _read_history_unlocked()
        items.insert(0, entry)
        items = items[:50]
        HISTORY_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    return entry


def _read_history_unlocked() -> list:
    if not HISTORY_FILE.exists():
        return []
    try:
        data = json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def list_voice_homeworks() -> list:
    with _HISTORY_LOCK:
        return _read_history_unlocked()
