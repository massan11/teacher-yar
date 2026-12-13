import { store } from "./store.js";
import { createI18n } from "./i18n.js";
import { renderDashboard, escapeHtml } from "./views/dashboard.js";
import { renderStudents } from "./views/students.js";
import { renderToolkit } from "./views/toolkit.js";
import { renderPlanner } from "./views/planner.js";
import { renderReports } from "./views/reports.js";

const t = createI18n(() => store.state.settings.lang);

let currentRoute = "dashboard";
let routeParams = {};
let deferredInstallPrompt = null;

const AVATARS = ["🦄", "🦖", "🦋", "🦁", "🐼", "🐰", "🦊", "🐝", "🚀", "🌟"];

function applyDocumentDirection() {
  const lang = store.state.settings.lang === "en" ? "en" : "fa";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  document.title = `${t("appName")} — ${t("appSubtitle")}`;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove("show"), 2800);
}

function openModal(contentEl) {
  const backdrop = document.getElementById("modalBackdrop");
  const sheet = document.getElementById("modalSheet");
  sheet.innerHTML = "";
  sheet.appendChild(contentEl);
  backdrop.classList.add("open");

  const close = () => {
    backdrop.classList.remove("open");
    sheet.innerHTML = "";
  };

  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };
  return close;
}

function openStudentModal(existing = null) {
  const form = document.createElement("div");
  const selectedEmoji = existing?.avatarEmoji || "🦄";
  form.innerHTML = `
    <h3 style="margin-top:0">${existing ? `✏️ ${t("editStudent")}` : `👧 ${t("addStudent")}`}</h3>
    <div class="form-grid">
      <div class="field">
        <label>${t("avatarEmoji")}</label>
        <div class="row-wrap" id="avatarPicker">
          ${AVATARS.map(
            (em) =>
              `<button type="button" class="chip-toggle ${em === selectedEmoji ? "selected" : ""}" data-em="${em}" style="font-size:1.3rem">${em}</button>`
          ).join("")}
        </div>
      </div>
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("studentName")}</label>
          <input class="input" id="stuName" value="${escapeHtml(existing?.name || "")}" />
        </div>
        <div class="field">
          <label>${t("age")}</label>
          <input class="input" id="stuAge" type="number" min="3" max="18" value="${existing?.age || 7}" />
        </div>
      </div>
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("level")}</label>
          <input class="input" id="stuLevel" value="${escapeHtml(existing?.level || "Pre-A1 Starters")}" />
        </div>
        <div class="field">
          <label>${t("parentName")}</label>
          <input class="input" id="stuParent" value="${escapeHtml(existing?.parentName || "")}" />
        </div>
      </div>
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("parentPhone")}</label>
          <input class="input" id="stuPhone" type="tel" dir="ltr" value="${escapeHtml(existing?.parentPhone || "")}" placeholder="0912..." />
        </div>
        <div class="field">
          <label>${t("tuitionAmount")} (${escapeHtml(store.state.settings.currency)})</label>
          <input class="input" id="stuTuition" value="${escapeHtml(existing?.tuitionAmount || "")}" placeholder="2,000,000" />
        </div>
      </div>
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("packageSessions")}</label>
          <input class="input" id="stuPkg" type="number" min="1" value="${existing?.packageSessions || 8}" />
        </div>
        <div class="field">
          <label>${t("usedSessions")}</label>
          <input class="input" id="stuUsed" type="number" min="0" value="${existing?.usedSessions || 0}" />
        </div>
      </div>
      <div class="field">
        <label>${t("notes")}</label>
        <textarea class="textarea" id="stuNotes" style="min-height:68px">${escapeHtml(existing?.notes || "")}</textarea>
      </div>
      ${
        !existing
          ? `
        <hr style="border:none;border-top:1px solid var(--border);margin:4px 0" />
        <div class="field">
          <label>📅 ${t("weeklyDaysOptional")}</label>
          <div class="row-wrap" id="stuDaysPicker">
            ${["sat", "sun", "mon", "tue", "wed", "thu", "fri"]
              .map((d) => `<button type="button" class="chip-toggle" data-day="${d}">${t(d)}</button>`)
              .join("")}
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("time")}</label>
            <input class="input" id="stuClsTime" type="time" value="17:00" />
          </div>
          <div class="field">
            <label>${t("duration")}</label>
            <input class="input" id="stuClsDur" type="number" value="45" min="15" max="180" />
          </div>
        </div>
      `
          : ""
      }
    </div>
    <div class="row-wrap" style="justify-content:flex-end;margin-top:14px">
      <button class="btn btn-soft" id="stuCancel">${t("cancel")}</button>
      <button class="btn btn-primary" id="stuSave">${t("save")}</button>
    </div>
  `;

  let pickedEmoji = selectedEmoji;
  const pickedDays = new Set();
  form.querySelectorAll("[data-em]").forEach((btn) => {
    btn.onclick = () => {
      pickedEmoji = btn.dataset.em;
      form.querySelectorAll("[data-em]").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
    };
  });
  form.querySelectorAll("[data-day]").forEach((btn) => {
    btn.onclick = () => {
      const d = btn.dataset.day;
      if (pickedDays.has(d)) pickedDays.delete(d);
      else pickedDays.add(d);
      btn.classList.toggle("selected", pickedDays.has(d));
    };
  });

  const close = openModal(form);
  form.querySelector("#stuCancel").onclick = close;
  form.querySelector("#stuSave").onclick = () => {
    const name = form.querySelector("#stuName").value.trim();
    if (!name) return;
    const payload = {
      avatarEmoji: pickedEmoji,
      name,
      age: Number(form.querySelector("#stuAge").value) || 7,
      level: form.querySelector("#stuLevel").value.trim(),
      parentName: form.querySelector("#stuParent").value.trim(),
      parentPhone: form.querySelector("#stuPhone").value.trim(),
      tuitionAmount: form.querySelector("#stuTuition").value.trim(),
      packageSessions: Number(form.querySelector("#stuPkg").value) || 8,
      usedSessions: Number(form.querySelector("#stuUsed").value) || 0,
      notes: form.querySelector("#stuNotes").value.trim()
    };
    if (existing?.id) payload.id = existing.id;
    const savedStu = store.upsertStudent(payload);

    if (!existing && pickedDays.size > 0 && savedStu?.id) {
      const time = form.querySelector("#stuClsTime")?.value || "17:00";
      const duration = Number(form.querySelector("#stuClsDur")?.value) || 45;
      store.addClassSessionsBulk(
        Array.from(pickedDays).map((day) => ({
          studentId: savedStu.id,
          day,
          time,
          duration,
          topic: savedStu.level || "",
          homework: ""
        }))
      );
    }
    close();
  };
}

function openSettingsModal() {
  const s = store.state.settings;
  const box = document.createElement("div");
  box.innerHTML = `
    <h3 style="margin-top:0">⚙️ ${t("settings")}</h3>
    <div class="form-grid">
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("teacherNameLabel")}</label>
          <input class="input" id="setTeacher" value="${escapeHtml(s.teacherName || "")}" />
        </div>
        <div class="field">
          <label>${t("currencyLabel")}</label>
          <input class="input" id="setCurrency" value="${escapeHtml(s.currency || "تومان")}" />
        </div>
      </div>

      <hr style="border:none;border-top:1px solid var(--border);margin:6px 0" />
      <div class="row-between">
        <h4 style="margin:0">🔐 ${t("serverKeysTitle")}</h4>
        <div id="setLiveStatus" class="row-wrap"></div>
      </div>
      <div class="field">
        <label>${t("aiProviderLabel")}</label>
        <select class="select" id="setAiProvider">
          <option value="gemini" ${s.aiProvider !== "openai" && s.aiProvider !== "none" ? "selected" : ""}>${t("aiProviderGemini")}</option>
          <option value="openai" ${s.aiProvider === "openai" ? "selected" : ""}>${t("aiProviderOpenAI")}</option>
          <option value="none" ${s.aiProvider === "none" ? "selected" : ""}>${t("aiProviderNone")}</option>
        </select>
      </div>
      <div class="field">
        <label>${t("aiKeyLabel")}</label>
        <input class="input" id="setAiKey" type="password" dir="ltr" value="${escapeHtml(s.aiApiKey || "")}" placeholder="AQ.... / AIza..." />
      </div>
      <div class="field">
        <label>${t("serverBaleLabel")}</label>
        <input class="input" id="setServerBale" type="password" dir="ltr" value="${escapeHtml(s.baleToken || "")}" placeholder="1234567890:ABC..." />
      </div>

      <hr style="border:none;border-top:1px solid var(--border);margin:6px 0" />
      <h4 style="margin:0">☁️ ${t("syncTitle")}</h4>
      <div class="field">
        <label>${t("syncUrlLabel")}</label>
        <input class="input" id="setSyncUrl" dir="ltr" value="${escapeHtml(s.syncUrl || "")}" placeholder="https://yourdomain.com" />
      </div>
      <div class="form-grid form-grid-2">
        <div class="field">
          <label>${t("syncIdLabel")}</label>
          <input class="input" id="setSyncId" dir="ltr" value="${escapeHtml(s.syncId || "")}" placeholder="e.g. sara-teacher" />
        </div>
        <div class="field">
          <label>${t("syncPinLabel")}</label>
          <input class="input" id="setSyncPin" type="password" dir="ltr" value="${escapeHtml(s.syncPin || "")}" placeholder="••••" />
        </div>
      </div>
      <div>
        <button class="btn btn-sm btn-secondary" id="btnSyncNow">🔄 ${t("syncNowBtn")}</button>
      </div>

      <hr style="border:none;border-top:1px solid var(--border);margin:6px 0" />
      <h4 style="margin:0">${t("backupTitle")}</h4>
      <div class="row-wrap">
        <button class="btn btn-sm btn-primary" id="btnExportJson">⬇️ ${t("exportBackup")}</button>
        <label class="btn btn-sm btn-soft" style="cursor:pointer">
          ⬆️ ${t("importBackup")}
          <input type="file" id="inputImportJson" accept=".json,application/json" style="display:none" />
        </label>
        <button class="btn btn-sm btn-soft" style="color:var(--coral)" id="btnResetDemo">🔄 ${t("resetDemoData")}</button>
      </div>
    </div>
    <div class="row-wrap" style="justify-content:flex-end;margin-top:16px">
      <button class="btn btn-soft" id="setCancel">${t("cancel")}</button>
      <button class="btn btn-primary" id="setSave">${t("save")}</button>
    </div>
  `;

  const close = openModal(box);
  fetch("./api/status")
    .then((r) => (r.ok ? r.json() : null))
    .then((st) => {
      const slot = box.querySelector("#setLiveStatus");
      if (!slot || !st) return;
      slot.innerHTML = `
        <span class="badge ${st.aiConfigured ? "badge-green" : "badge-coral"}">AI: ${st.aiConfigured ? "✓" : "✕"}</span>
        <span class="badge ${st.bale?.ok ? "badge-green" : "badge-amber"}">Bale: ${st.bale?.ok ? "✓" : "✕"}</span>
      `;
    })
    .catch(() => {});

  const syncFromInputs = () => {
    const aiKey = box.querySelector("#setAiKey").value.trim();
    const baleTok = box.querySelector("#setServerBale").value.trim();
    let provider = box.querySelector("#setAiProvider").value;
    if (aiKey && provider === "none") {
      provider = aiKey.startsWith("sk-") ? "openai" : "gemini";
    }
    store.updateSettings({
      teacherName: box.querySelector("#setTeacher").value.trim(),
      currency: box.querySelector("#setCurrency").value.trim() || "تومان",
      aiProvider: provider,
      aiApiKey: aiKey,
      baleToken: baleTok,
      syncUrl: box.querySelector("#setSyncUrl").value.trim(),
      syncId: box.querySelector("#setSyncId").value.trim(),
      syncPin: box.querySelector("#setSyncPin").value.trim()
    });
    return { aiKey, baleTok, provider };
  };

  box.querySelector("#btnSyncNow").onclick = async () => {
    syncFromInputs();
    try {
      await store.pullSync(true);
      showToast(t("syncSuccessToast"));
    } catch (err) {
      showToast(err.message);
    }
  };

  box.querySelector("#setCancel").onclick = close;
  box.querySelector("#setSave").onclick = async () => {
    const { aiKey, baleTok, provider } = syncFromInputs();
    if (aiKey || baleTok) {
      try {
        const res = await fetch("./api/settings/credentials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            geminiKey: provider === "gemini" ? aiKey : "",
            baleToken: baleTok
          })
        });
        if (res.ok) showToast(t("serverKeysSavedToast"));
      } catch {
        // Standalone mobile / offline mode: key is still saved in localStorage
      }
    }
    close();
  };

  box.querySelector("#btnExportJson").onclick = () => {
    const blob = new Blob([store.exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `teacheryar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  box.querySelector("#inputImportJson").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      store.importJSON(text);
      close();
      showToast(t("backupImportedToast"));
    } catch {
      showToast(t("invalidBackupToast"));
    }
  };

  box.querySelector("#btnResetDemo").onclick = () => {
    store.resetDemo();
    close();
  };
}

function navigate(route, params = {}) {
  currentRoute = route;
  routeParams = params;
  renderApp();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderApp() {
  applyDocumentDirection();

  // Topbar labels
  document.getElementById("brandTitle").textContent = t("appName");
  document.getElementById("brandSub").textContent = t("appSubtitle");
  document.getElementById("btnLang").textContent = t("langToggle");
  document.getElementById("btnSettings").title = t("settings");

  // Bottom Nav
  const navItems = [
    { id: "dashboard", icon: "🏠", label: t("navDashboard") },
    { id: "students", icon: "👧", label: t("navStudents") },
    { id: "toolkit", icon: "🎮", label: t("navToolkit") },
    { id: "planner", icon: "✨", label: t("navPlanner") },
    { id: "reports", icon: "💬", label: t("navReports") }
  ];

  const navEl = document.getElementById("bottomNav");
  navEl.innerHTML = navItems
    .map(
      (n) => `
      <button class="nav-item ${currentRoute === n.id ? "active" : ""}" data-nav="${n.id}">
        <span class="nav-icon">${n.icon}</span>
        <span>${n.label}</span>
      </button>
    `
    )
    .join("");
  navEl.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.onclick = () => navigate(btn.dataset.nav);
  });

  // PWA Install Banner
  const installSlot = document.getElementById("installBannerSlot");
  if (deferredInstallPrompt) {
    installSlot.innerHTML = `
      <div class="install-banner">
        <div>
          <strong>📲 ${t("installApp")}</strong>
          <div style="font-size:0.8rem;color:var(--text-muted)">${t("installHint")}</div>
        </div>
        <button class="btn btn-sm btn-primary" id="btnInstallPwa">${t("installApp")}</button>
      </div>
    `;
    installSlot.querySelector("#btnInstallPwa").onclick = async () => {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installSlot.innerHTML = "";
    };
  } else {
    installSlot.innerHTML = "";
  }

  // Active View
  const main = document.getElementById("viewRoot");
  main.innerHTML = "";
  const ctx = {
    t,
    params: routeParams,
    navigate,
    showToast,
    openModal,
    openStudentModal
  };

  let viewEl;
  if (currentRoute === "dashboard") viewEl = renderDashboard(ctx);
  else if (currentRoute === "students") viewEl = renderStudents(ctx);
  else if (currentRoute === "toolkit") viewEl = renderToolkit(ctx);
  else if (currentRoute === "planner") viewEl = renderPlanner(ctx);
  else viewEl = renderReports(ctx);

  main.appendChild(viewEl);
}

// Global UI bindings
document.getElementById("btnLang").onclick = () => {
  const next = store.state.settings.lang === "fa" ? "en" : "fa";
  store.updateSettings({ lang: next });
};

document.getElementById("btnSettings").onclick = openSettingsModal;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  renderApp();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

store.subscribe(() => renderApp());
renderApp();
store.pullSync(false).catch(() => {});
