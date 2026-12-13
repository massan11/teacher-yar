"""FastAPI backend + PWA static server + Bale bot host for TeacherYar."""

import argparse
import hashlib
import hmac
import json
import mimetypes
import re
import secrets
import socket
import sys
import threading
import webbrowser
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from ai_service import (
    BUNDLE_DIR,
    DATA_DIR,
    analyze_class_audio,
    generate_ai_flashcards,
    generate_ai_lesson,
    get_gemini_key,
    get_gemini_model,
    list_voice_homeworks,
    save_credentials,
    save_voice_homework_record,
)
from bale_bot import (
    get_bot_info,
    list_bale_chats,
    send_bale_message,
    start_bale_bot_thread,
)

STATIC_DIR = BUNDLE_DIR
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript", ".js")

_STOP_EVENT = None
_BOT_THREAD = None
_START_BOT = True


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _STOP_EVENT, _BOT_THREAD
    if _START_BOT:
        _BOT_THREAD, _STOP_EVENT = start_bale_bot_thread()
    yield
    if _STOP_EVENT is not None:
        _STOP_EVENT.set()


app = FastAPI(title="TeacherYar Smart Server", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class SyncPayload(BaseModel):
    workspaceId: str
    pin: str
    updatedAt: str = ""
    data: dict


class CredentialsRequest(BaseModel):
    geminiKey: str = ""
    baleToken: str = ""


class LessonRequest(BaseModel):
    topic: str
    ageGroup: str = "5-7"
    duration: int = 45
    esaType: str = "straight_arrow"


class FlashcardRequest(BaseModel):
    topic: str
    count: int = 8


class BaleSendRequest(BaseModel):
    chatId: str | int
    text: str


@app.get("/api/status")
def api_status():
    return {
        "aiConfigured": bool(get_gemini_key()),
        "model": get_gemini_model(),
        "bale": get_bot_info(),
        "voiceCount": len(list_voice_homeworks()),
    }


@app.post("/api/ai/lesson")
def api_ai_lesson(req: LessonRequest):
    try:
        plan = generate_ai_lesson(
            topic=req.topic,
            age_group=req.ageGroup,
            duration=req.duration,
            esa_type=req.esaType,
        )
        return {"ok": True, "plan": plan}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/ai/flashcards")
def api_ai_flashcards(req: FlashcardRequest):
    try:
        deck = generate_ai_flashcards(topic=req.topic, count=req.count)
        return {"ok": True, "deck": deck}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/ai/analyze-audio")
async def api_analyze_audio(
    file: UploadFile = File(...),
    studentName: str = Form(""),
    ageGroup: str = Form("5-12"),
    extraContext: str = Form(""),
    sessionLabel: str = Form(""),
    termName: str = Form(""),
    sendToBaleChatId: str = Form(""),
):
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio file")

    mime = file.content_type or mimetypes.guess_type(file.filename or "")[0] or "audio/ogg"
    try:
        analysis = analyze_class_audio(
            audio_bytes=audio_bytes,
            mime_type=mime,
            student_name=studentName.strip(),
            age_group=ageGroup.strip() or "5-12",
            extra_context=extraContext.strip(),
            session_label=sessionLabel.strip(),
            term_name=termName.strip(),
        )
        saved = save_voice_homework_record(
            {
                "source": "webapp",
                "studentName": studentName.strip() or "کلاس زبان",
                "filename": file.filename or "recording.webm",
                **analysis,
            }
        )

        bale_sent = False
        if sendToBaleChatId.strip():
            msg = analysis.get("parentMessageFa") or analysis.get("homeworkKids") or ""
            if msg:
                send_bale_message(sendToBaleChatId.strip(), msg)
                bale_sent = True

        return {"ok": True, "result": saved, "baleSent": bale_sent}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/voice-homeworks")
def api_voice_homeworks():
    return {"items": list_voice_homeworks()}


@app.get("/api/bale/chats")
def api_bale_chats():
    return {"chats": list_bale_chats()}


@app.post("/api/bale/send")
def api_bale_send(req: BaleSendRequest):
    try:
        resp = send_bale_message(req.chatId, req.text)
        return {"ok": True, "result": resp.get("result")}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/settings/credentials")
def api_save_credentials(req: CredentialsRequest):
    global _STOP_EVENT, _BOT_THREAD
    save_credentials(req.geminiKey, req.baleToken)
    if req.baleToken.strip() and (_BOT_THREAD is None or not _BOT_THREAD.is_alive()):
        _BOT_THREAD, _STOP_EVENT = start_bale_bot_thread()
    return {
        "ok": True,
        "aiConfigured": bool(get_gemini_key()),
        "bale": get_bot_info(),
    }


def _workspace_file(workspace_id: str) -> Path:
    clean = re.sub(r"[^a-zA-Z0-9_-]", "", workspace_id.strip().lower())
    if len(clean) < 3:
        raise HTTPException(status_code=400, detail="Workspace ID must be at least 3 characters (a-z, 0-9, -, _)")
    ws_dir = DATA_DIR / "workspaces"
    ws_dir.mkdir(parents=True, exist_ok=True)
    return ws_dir / f"{clean}.json"


def _hash_pin(salt: str, pin: str) -> str:
    return hashlib.sha256(f"{salt}:{pin}".encode("utf-8")).hexdigest()


@app.get("/api/sync")
def api_sync_get(workspaceId: str = Query(...), x_sync_pin: str = Header("")):
    ws_path = _workspace_file(workspaceId)
    if not ws_path.exists():
        return {"ok": True, "exists": False, "updatedAt": "", "data": None}
    stored = json.loads(ws_path.read_text(encoding="utf-8"))
    if not hmac.compare_digest(stored.get("pinHash", ""), _hash_pin(stored.get("salt", ""), x_sync_pin)):
        raise HTTPException(status_code=401, detail="Invalid sync PIN")
    return {"ok": True, "exists": True, "updatedAt": stored.get("updatedAt", ""), "data": stored.get("data")}


@app.post("/api/sync")
def api_sync_post(req: SyncPayload):
    if len(req.pin.strip()) < 4:
        raise HTTPException(status_code=400, detail="Sync PIN must be at least 4 characters")
    ws_path = _workspace_file(req.workspaceId)
    if ws_path.exists():
        stored = json.loads(ws_path.read_text(encoding="utf-8"))
        if not hmac.compare_digest(stored.get("pinHash", ""), _hash_pin(stored.get("salt", ""), req.pin)):
            raise HTTPException(status_code=401, detail="Invalid sync PIN")
        salt = stored["salt"]
    else:
        salt = secrets.token_hex(8)
    record = {
        "salt": salt,
        "pinHash": _hash_pin(salt, req.pin),
        "updatedAt": req.updatedAt,
        "data": req.data,
    }
    ws_path.write_text(json.dumps(record, ensure_ascii=False), encoding="utf-8")
    return {"ok": True, "updatedAt": req.updatedAt}


# Serve PWA static files safely
@app.get("/{file_path:path}")
def serve_pwa(file_path: str):
    rel = file_path or "index.html"
    target = (STATIC_DIR / rel).resolve()
    if not str(target).startswith(str(STATIC_DIR)) or not target.is_file():
        if rel == "index.html":
            raise HTTPException(status_code=404, detail="index.html not found")
        raise HTTPException(status_code=404, detail="Not found")

    # Never serve private server/env files via static route
    blocked_names = {
        ".env",
        ".env.example",
        "server.py",
        "ai_service.py",
        "bale_bot.py",
        "run_server.py",
        "desktop_app.py",
    }
    if target.name in blocked_names or "data" in target.relative_to(STATIC_DIR).parts:
        raise HTTPException(status_code=404, detail="Not found")

    media_type = mimetypes.guess_type(str(target))[0]
    if target.suffix == ".webmanifest":
        media_type = "application/manifest+json; charset=utf-8"
    elif target.suffix in {".js", ".mjs"}:
        media_type = "application/javascript; charset=utf-8"
    return FileResponse(target, media_type=media_type)


def get_local_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


def start_uvicorn_background(port: int = 8080):
    """Run Uvicorn in a daemon thread (used by the Windows desktop launcher)."""
    log_cfg = None if sys.stdout is None else uvicorn.config.LOGGING_CONFIG
    config = uvicorn.Config(app, host="0.0.0.0", port=port, log_level="warning", log_config=log_cfg)
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True, name="teacheryar-uvicorn")
    thread.start()
    return server, thread


def main():
    global _START_BOT
    parser = argparse.ArgumentParser(description="Run TeacherYar Smart Server + Bale Bot")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--no-bot", action="store_true")
    args = parser.parse_args()

    _START_BOT = not args.no_bot
    local_ip = get_local_ip()
    print("TeacherYar Smart Server running:")
    print(f"  Local:   http://localhost:{args.port}")
    print(f"  Wi-Fi:   http://{local_ip}:{args.port}")
    if _START_BOT:
        print("  Bale Bot: @ostad_fadaee_bot polling enabled")
    if not args.no_browser:
        webbrowser.open(f"http://localhost:{args.port}")
    uvicorn.run(app, host="0.0.0.0", port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
