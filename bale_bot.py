"""Bale Messenger bot integration (@ostad_fadaee_bot) for TeacherYar.

Receives recorded class voice/audio notes, analyzes them with Gemini AI,
designs kids' homework & parent updates, and exposes chat/send helpers.
"""

import json
import mimetypes
import threading
import time
from datetime import datetime
from pathlib import Path

import requests

from ai_service import (
    DATA_DIR,
    analyze_class_audio,
    generate_ai_lesson,
    get_bale_token,
    save_voice_homework_record,
)

BALE_API_BASE = "https://tapi.bale.ai"
CHATS_FILE = DATA_DIR / "bale_chats.json"
_CHATS_LOCK = threading.Lock()
_BOT_STATE = {"running": False, "username": "", "first_name": "", "last_error": ""}

AUDIO_EXTS = {".ogg", ".oga", ".mp3", ".wav", ".m4a", ".aac", ".webm", ".flac", ".opus"}


def _api_url(token: str, method: str) -> str:
    return f"{BALE_API_BASE}/bot{token}/{method}"


def get_bot_info() -> dict:
    token = get_bale_token()
    if not token:
        return {"ok": False, "configured": False}
    try:
        r = requests.get(_api_url(token, "getMe"), timeout=8)
        data = r.json()
        if data.get("ok"):
            res = data["result"]
            _BOT_STATE["username"] = res.get("username", "")
            _BOT_STATE["first_name"] = res.get("first_name", "")
            return {
                "ok": True,
                "configured": True,
                "running": _BOT_STATE["running"],
                "username": _BOT_STATE["username"],
                "first_name": _BOT_STATE["first_name"],
            }
        return {"ok": False, "configured": True, "error": str(data)}
    except Exception as exc:
        return {"ok": False, "configured": True, "error": str(exc)}


def send_bale_message(chat_id: int | str, text: str) -> dict:
    """Send a text message through the Bale bot."""
    token = get_bale_token()
    if not token:
        raise ValueError("Bale bot token is not configured.")
    chunks = [text[i : i + 3900] for i in range(0, len(text), 3900)] or [""]
    last_resp = {}
    for chunk in chunks:
        r = requests.post(
            _api_url(token, "sendMessage"),
            json={"chat_id": chat_id, "text": chunk},
            timeout=15,
        )
        last_resp = r.json()
        if not last_resp.get("ok"):
            raise RuntimeError(last_resp.get("description") or str(last_resp))
    return last_resp


def _save_chat(chat: dict):
    if not chat or "id" not in chat:
        return
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    title = (
        chat.get("title")
        or " ".join(x for x in [chat.get("first_name", ""), chat.get("last_name", "")] if x).strip()
        or chat.get("username")
        or str(chat["id"])
    )
    entry = {
        "chat_id": chat["id"],
        "title": title,
        "username": chat.get("username", ""),
        "type": chat.get("type", "private"),
        "lastSeen": datetime.now().isoformat(timespec="seconds"),
    }
    with _CHATS_LOCK:
        chats = _read_chats_unlocked()
        chats = [c for c in chats if str(c.get("chat_id")) != str(entry["chat_id"])]
        chats.insert(0, entry)
        CHATS_FILE.write_text(json.dumps(chats[:30], ensure_ascii=False, indent=2), encoding="utf-8")


def _read_chats_unlocked() -> list:
    if not CHATS_FILE.exists():
        return []
    try:
        data = json.loads(CHATS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def list_bale_chats() -> list:
    with _CHATS_LOCK:
        return _read_chats_unlocked()


def _download_bale_file(token: str, file_id: str) -> bytes:
    r = requests.get(_api_url(token, "getFile"), params={"file_id": file_id}, timeout=15)
    info = r.json()
    if not info.get("ok"):
        raise RuntimeError(f"getFile failed: {info}")
    file_path = info["result"]["file_path"]
    dl_url = file_path if file_path.startswith("http") else f"{BALE_API_BASE}/file/bot{token}/{file_path.lstrip('/')}"
    file_resp = requests.get(dl_url, timeout=60)
    file_resp.raise_for_status()
    return file_resp.content


def _extract_audio_meta(msg: dict):
    """Return (file_id, mime_type, filename) if the Bale message contains voice/audio."""
    if msg.get("voice"):
        v = msg["voice"]
        return v["file_id"], v.get("mime_type") or "audio/ogg", "voice.ogg"
    if msg.get("audio"):
        a = msg["audio"]
        fname = a.get("file_name") or "class_audio.mp3"
        mime = a.get("mime_type") or mimetypes.guess_type(fname)[0] or "audio/mpeg"
        return a["file_id"], mime, fname
    if msg.get("document"):
        d = msg["document"]
        fname = d.get("file_name") or ""
        ext = Path(fname).suffix.lower()
        mime = d.get("mime_type") or ""
        if mime.startswith("audio/") or ext in AUDIO_EXTS:
            return d["file_id"], mime or mimetypes.guess_type(fname)[0] or "audio/mpeg", fname or "audio.ogg"
    return None


def _handle_message(token: str, msg: dict):
    chat = msg.get("chat") or {}
    chat_id = chat.get("id")
    if not chat_id:
        return
    _save_chat(chat)

    audio_meta = _extract_audio_meta(msg)
    if audio_meta:
        file_id, mime_type, filename = audio_meta
        caption = (msg.get("caption") or "").strip()
        send_bale_message(
            chat_id,
            "🎧 ویس کلاس دریافت شد! هوش مصنوعی در حال گوش دادن و طراحی مشق و گزارش والدین است...",
        )
        try:
            audio_bytes = _download_bale_file(token, file_id)
            analysis = analyze_class_audio(
                audio_bytes=audio_bytes,
                mime_type=mime_type,
                student_name=caption,
            )
            save_voice_homework_record(
                {
                    "source": "bale",
                    "studentName": caption or chat.get("first_name") or "شاگرد کلاس",
                    "filename": filename,
                    "baleChatId": chat_id,
                    **analysis,
                }
            )

            vocab_lines = "\n".join(
                f"• {v.get('emoji', '📘')} {v.get('word', '')} ({v.get('meaning', '')})"
                for v in (analysis.get("vocabulary") or [])
            )
            teacher_reply = (
                f"✅ تحلیل کلاس (روش ESA) انجام شد!\n\n"
                f"📖 خلاصه جلسه:\n{analysis.get('summaryFa', '-')}\n\n"
                f"🧩 موضوعات:\n{analysis.get('topicsCovered', '-')}\n\n"
                f"🎯 ارزیابی مراحل ESA:\n{analysis.get('esaNotes', '-')}\n\n"
                f"🔤 واژگان کلیدی:\n{vocab_lines or '-'}\n\n"
                f"📝 نکات تمرینی (Study):\n{analysis.get('mistakesOrFocus', '-')}\n\n"
                f"🚀 تکلیف خلاقانه (Activate):\n{analysis.get('homeworkKids', '-')}"
            )
            send_bale_message(chat_id, teacher_reply)

            parent_msg = analysis.get("parentMessageFa")
            if parent_msg:
                send_bale_message(chat_id, f"📩 پیام آماده برای ارسال به والدین:\n\n{parent_msg}")
        except Exception as exc:
            send_bale_message(chat_id, f"❌ خطا در تحلیل ویس کلاس: {exc}")
        return

    text = (msg.get("text") or "").strip()
    if text.startswith("/start") or text.startswith("/help"):
        welcome = (
            "سلام استاد عزیز! به بازوی هوشمند **تیچریار (TeacherYar)** خوش آمدید 🦉🌟\n\n"
            "🎙️ **ارسال ویس کلاس برای طراحی مشق:**\n"
            "کافیست بعد از پایان هر کلاس، ویس یا فایل صوتی ضبط‌شده کلاس را همینجا بفرستید (یا فوروارد کنید). "
            "می‌توانید در کپشن اسم شاگرد را بنویسید (مثلاً: سارا ۷ ساله).\n"
            "من به فایل صوتی گوش می‌دهم و بلافاصله:\n"
            "1️⃣ خلاصه درس و لغات کار شده\n"
            "2️⃣ تکلیف جذاب متناسب با سطح کودک\n"
            "3️⃣ پیام آماده برای والدین\n"
            "را برایتان می‌فرستم و در وب‌اپ تیچریار هم ذخیره می‌کنم!\n\n"
            "✨ همچنین می‌توانید بنویسید:\n`/lesson Animals` تا یک طرح درس فوری بسازم."
        )
        send_bale_message(chat_id, welcome)
        return

    if text.startswith("/lesson"):
        topic = text[len("/lesson") :].strip() or "Animals"
        try:
            plan = generate_ai_lesson(topic=topic)
            reply = (
                f"📖 {plan.get('title', topic)}\n\n"
                f"1️⃣ Engage (درگیرسازی):\n{plan.get('engage', '')}\n\n"
                f"2️⃣ Study (آموزش و تمرین):\n{plan.get('study', '')}\n\n"
                f"3️⃣ Activate (بکارگیری آزاد):\n{plan.get('activate', '')}\n\n"
                f"🏠 Homework:\n{plan.get('homework', '')}"
            )
            send_bale_message(chat_id, reply)
        except Exception as exc:
            send_bale_message(chat_id, f"❌ خطا در ساخت طرح درس: {exc}")


def run_polling_loop(stop_event: threading.Event | None = None):
    """Long-poll Bale getUpdates continuously."""
    token = get_bale_token()
    if not token:
        _BOT_STATE["running"] = False
        return

    _BOT_STATE["running"] = True
    offset = 0
    while stop_event is None or not stop_event.is_set():
        try:
            r = requests.get(
                _api_url(token, "getUpdates"),
                params={"offset": offset, "timeout": 20},
                timeout=30,
            )
            data = r.json()
            if data.get("ok"):
                for upd in data.get("result", []):
                    offset = max(offset, upd["update_id"] + 1)
                    msg = upd.get("message") or upd.get("edited_message")
                    if msg:
                        _handle_message(token, msg)
                _BOT_STATE["last_error"] = ""
            else:
                _BOT_STATE["last_error"] = str(data)
                time.sleep(4)
        except Exception as exc:
            _BOT_STATE["last_error"] = str(exc)
            time.sleep(5)
    _BOT_STATE["running"] = False


def start_bale_bot_thread() -> tuple[threading.Thread | None, threading.Event]:
    stop_event = threading.Event()
    if not get_bale_token():
        return None, stop_event
    t = threading.Thread(target=run_polling_loop, args=(stop_event,), daemon=True, name="bale-bot-poller")
    t.start()
    return t, stop_event


if __name__ == "__main__":
    print("Starting Bale bot (@ostad_fadaee_bot)...")
    run_polling_loop()
