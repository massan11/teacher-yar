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


def analyze_class_audio(
    audio_bytes: bytes,
    mime_type: str = "audio/ogg",
    student_name: str = "",
    age_group: str = "5-12",
    extra_context: str = "",
    api_key: str = "",
) -> dict:
    """Listen to a recorded online kids English class audio and generate homework & parent update."""
    client = _get_client(api_key)
    model = get_gemini_model()

    student_hint = f"Student name: {student_name}. " if student_name else ""
    ctx_hint = f"Teacher note: {extra_context}. " if extra_context else ""

    prompt = (
        "You are an expert assistant for an Iranian online English teacher who teaches kids "
        f"(ages {age_group}) using the ESA (Engage - Study - Activate) teaching methodology. {student_hint}{ctx_hint}"
        "Listen carefully to this recorded class audio (which may mix English and Persian). "
        "Analyze what was taught during Engage, Study, and Activate, what words/sentences the child practiced, "
        "and any pronunciation or grammar points to reinforce. Then design creative Activate-stage homework.\n\n"
        "Return STRICTLY valid JSON with these exact keys:\n"
        "{\n"
        '  "summaryFa": "خلاصه کوتاه و گرم کلاس به فارسی (۲ تا ۳ جمله)",\n'
        '  "topicsCovered": "موضوعات و گرامر یا ساختارهای کار شده در جلسه",\n'
        '  "esaNotes": "ارزیابی مراحل ESA (درگیرسازی Engage، آموزش Study و بکارگیری Activate در این جلسه به فارسی)",\n'
        '  "vocabulary": [{"word": "Lion", "meaning": "شیر", "emoji": "🦁", "phonetic": "/ˈlaɪ.ən/"}],\n'
        '  "mistakesOrFocus": "نکات یا تلفظ‌هایی که خوب بود یا نیاز به مرور در مرحله Study دارد (به فارسی)",\n'
        '  "homeworkKids": "تکلیف مرحله Activate برای خانه: خلاقانه، شاد و ارتباطی برای کودک (به فارسی همراه با مثال‌های انگلیسی، مثل نقاشی و معرفی صوتی، نقش‌آفرینی یا ویس کوتاه ۲۰ ثانیه‌ای)",\n'
        '  "parentMessageFa": "یک پیام کامل، محترمانه و آماده ارسال برای والدین در بله/واتساپ شامل خلاصه کلاس، نکات مثبت و تکلیف",\n'
        '  "parentMessageEn": "A warm concise parent update message in English including topic and Activate homework"\n'
        "}\n"
        "Include 4 to 8 key vocabulary items heard in the recording (or closely matching the lesson topic if audio is brief)."
    )

    uploaded_file = None
    tmp_path = None
    try:
        # Use Files API for larger recordings (>10 MB), inline bytes for fast voice notes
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
        return _clean_json_response(resp.text)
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
