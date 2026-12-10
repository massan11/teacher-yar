"""Windows standalone desktop launcher for TeacherYar (no Python install needed)."""

import os
import socket
import subprocess
import time
import tkinter as tk
import webbrowser
from pathlib import Path
from tkinter import messagebox

from ai_service import BUNDLE_DIR, get_bale_token, get_gemini_key
from server import get_local_ip, start_uvicorn_background

PORT = int(os.environ.get("PORT", "8080"))


def is_port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.4)
        return s.connect_ex(("127.0.0.1", port)) == 0


def open_app_window(url: str):
    """Prefer Edge/Chrome --app mode for a native desktop window; fallback to default browser."""
    candidates = [
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for exe in candidates:
        if os.path.exists(exe):
            try:
                subprocess.Popen([exe, f"--app={url}"])
                return
            except OSError:
                pass
    webbrowser.open(url)


def main():
    local_url = f"http://127.0.0.1:{PORT}"
    if is_port_open(PORT):
        open_app_window(local_url)
        return

    server, _ = start_uvicorn_background(PORT)

    # Wait briefly until local server accepts connections
    for _ in range(30):
        if is_port_open(PORT):
            break
        time.sleep(0.15)

    wifi_ip = get_local_ip()
    wifi_url = f"http://{wifi_ip}:{PORT}"
    open_app_window(local_url)

    # Small desktop control window (keeps server & Bale bot alive cleanly)
    root = tk.Tk()
    root.title("تیچریار — TeacherYar")
    root.geometry("390x255")
    root.resizable(False, False)
    root.configure(bg="#f6f9fc")

    ico_path = Path(BUNDLE_DIR) / "assets" / "app.ico"
    if ico_path.exists():
        try:
            root.iconbitmap(str(ico_path))
        except Exception:
            pass

    tk.Label(
        root,
        text="🦉 تیچریار فعال است",
        font=("Tahoma", 13, "bold"),
        bg="#f6f9fc",
        fg="#0f766e",
    ).pack(pady=(14, 4))

    keys_ok = bool(get_gemini_key() and get_bale_token())
    status_text = (
        "هوش مصنوعی و بازوی بله آماده به کار هستند ✅"
        if keys_ok
        else "برای فعال‌سازی AI و بله، کلیدها را در تنظیمات (⚙️) داخل برنامه وارد کنید"
    )
    tk.Label(
        root,
        text=status_text,
        font=("Tahoma", 9),
        bg="#f6f9fc",
        fg="#475569",
        wraplength=350,
        justify="center",
    ).pack(pady=(0, 10))

    tk.Label(
        root,
        text=f"آدرس اتصال گوشی (Wi-Fi):\n{wifi_url}",
        font=("Segoe UI", 9, "bold"),
        bg="#e2e8f0",
        fg="#1e293b",
        padx=10,
        pady=6,
    ).pack(pady=(0, 12))

    btn_frame = tk.Frame(root, bg="#f6f9fc")
    btn_frame.pack()

    tk.Button(
        btn_frame,
        text="🌐 باز کردن پنجره برنامه",
        font=("Tahoma", 9, "bold"),
        bg="#0d9488",
        fg="#ffffff",
        relief="flat",
        padx=12,
        pady=6,
        cursor="hand2",
        command=lambda: open_app_window(local_url),
    ).grid(row=0, column=0, padx=5)

    def copy_wifi():
        root.clipboard_clear()
        root.clipboard_append(wifi_url)
        messagebox.showinfo("تیچریار", f"آدرس {wifi_url} کپی شد.")

    tk.Button(
        btn_frame,
        text="📱 کپی آدرس گوشی",
        font=("Tahoma", 9),
        bg="#ffffff",
        fg="#1e293b",
        relief="solid",
        bd=1,
        padx=10,
        pady=6,
        cursor="hand2",
        command=copy_wifi,
    ).grid(row=0, column=1, padx=5)

    def on_exit():
        server.should_exit = True
        root.destroy()

    def confirm_close():
        if messagebox.askyesno(
            "تیچریار",
            "با بستن این پنجره، سرور هوشمند و اتصال گوشی متوقف می‌شود.\nآیا مطمئن هستید؟",
        ):
            on_exit()
        else:
            root.iconify()

    tk.Button(
        root,
        text="خروج و بستن سرور",
        font=("Tahoma", 9),
        bg="#ffe4e6",
        fg="#be123c",
        relief="flat",
        padx=14,
        pady=5,
        cursor="hand2",
        command=on_exit,
    ).pack(pady=(12, 8))

    root.protocol("WM_DELETE_WINDOW", confirm_close)
    root.after(900, root.iconify)
    root.mainloop()


if __name__ == "__main__":
    main()
