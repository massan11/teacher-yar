import { store, getTodayWeekdayKey } from "../store.js";

export function renderDashboard({ t, navigate, showToast, openStudentModal }) {
  const { students, classes, settings } = store.state;
  const todayKey = getTodayWeekdayKey();
  const todayClasses = classes.filter((c) => c.day === todayKey);
  const totalStars = students.reduce((acc, s) => acc + (s.stars || 0), 0);
  const lowBalanceStudents = students.filter(
    (s) => (s.packageSessions || 0) - (s.usedSessions || 0) <= 2
  );

  const hour = new Date().getHours();
  const greetKey =
    hour < 12 ? "greetingMorning" : hour < 17 ? "greetingAfternoon" : "greetingEvening";
  const teacherDisplay = settings.teacherName?.trim() || t("teacherDefault");

  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <div class="hero-card">
      <h2>${t(greetKey)}، ${escapeHtml(teacherDisplay)} 🌟</h2>
      <p>${t("appSubtitle")}</p>
      <div id="dashAiStatus" class="row-wrap" style="margin-top:10px"></div>
    </div>

    <div class="stats-grid">
      <div class="stat-box">
        <span class="stat-value">${todayClasses.length}</span>
        <span class="stat-label">${t("todayClasses")}</span>
      </div>
      <div class="stat-box">
        <span class="stat-value">${students.length}</span>
        <span class="stat-label">${t("activeStudents")}</span>
      </div>
      <div class="stat-box">
        <span class="stat-value">${totalStars} ⭐</span>
        <span class="stat-label">${t("totalStarsGiven")}</span>
      </div>
      <div class="stat-box">
        <span class="stat-value" style="color:${lowBalanceStudents.length ? "var(--coral)" : "var(--success)"}">${lowBalanceStudents.length}</span>
        <span class="stat-label">${t("lowBalanceAlerts")}</span>
      </div>
    </div>

    <div class="section-header">
      <h3 class="section-title">${t("quickActions")}</h3>
    </div>
    <div class="quick-grid">
      <button class="quick-btn" data-action="go-toolkit">
        <span class="quick-emoji" style="background:var(--accent-soft)">🎮</span>
        <span>${t("openClassToolkit")}</span>
      </button>
      <button class="quick-btn" data-action="add-student">
        <span class="quick-emoji" style="background:var(--primary-soft)">👧</span>
        <span>${t("addStudentBtn")}</span>
      </button>
      <button class="quick-btn" data-action="go-planner">
        <span class="quick-emoji" style="background:var(--secondary-soft)">🎙️</span>
        <span>${t("voiceToHomeworkQuick")}</span>
      </button>
      <button class="quick-btn" data-action="go-reports">
        <span class="quick-emoji" style="background:var(--success-soft)">💬</span>
        <span>${t("sendParentReportBtn")}</span>
      </button>
    </div>

    <div class="section-header">
      <h3 class="section-title">${t("upcomingSchedule")}</h3>
      <button class="btn btn-sm btn-soft" data-action="go-schedule">${t("viewAll")}</button>
    </div>
    <div class="stack" id="dashTodayList"></div>

    <div class="section-header">
      <h3 class="section-title">${t("lowBalanceAlerts")}</h3>
    </div>
    <div class="stack" id="dashLowBalanceList"></div>
  `;

  wrap.querySelector('[data-action="go-toolkit"]').onclick = () => navigate("toolkit");
  wrap.querySelector('[data-action="add-student"]').onclick = () => openStudentModal();
  wrap.querySelector('[data-action="go-planner"]').onclick = () => navigate("planner", { subTab: "voice" });
  wrap.querySelector('[data-action="go-reports"]').onclick = () => navigate("reports");
  wrap.querySelector('[data-action="go-schedule"]').onclick = () => navigate("students", { tab: "schedule" });

  fetch("./api/status")
    .then((r) => (r.ok ? r.json() : null))
    .then((st) => {
      const slot = wrap.querySelector("#dashAiStatus");
      if (!slot || !st) return;
      const pills = [];
      if (st.aiConfigured) {
        pills.push(`<span class="badge" style="background:rgba(255,255,255,0.22);color:#fff">🤖 Gemini AI</span>`);
      }
      if (st.bale?.ok) {
        pills.push(`<span class="badge" style="background:rgba(255,255,255,0.22);color:#fff" dir="ltr">💬 @${escapeHtml(st.bale.username)}</span>`);
      }
      slot.innerHTML = pills.join("");
    })
    .catch(() => {});

  const todayList = wrap.querySelector("#dashTodayList");
  if (todayClasses.length === 0) {
    todayList.innerHTML = `<div class="card" style="color:var(--text-muted)">${t("noClassesToday")}</div>`;
  } else {
    todayClasses
      .slice()
      .sort((a, b) => (a.time || "").localeCompare(b.time || ""))
      .forEach((cls) => {
        const stu = students.find((s) => s.id === cls.studentId);
        const card = document.createElement("div");
        card.className = "card";
        const isDone = cls.status === "done";
        card.innerHTML = `
          <div class="row-between">
            <div class="row-wrap">
              <div class="avatar-circle">${stu?.avatarEmoji || "📚"}</div>
              <div>
                <div style="font-weight:800">${escapeHtml(stu?.name || "-")}</div>
                <div style="font-size:0.84rem;color:var(--text-muted)">
                  🕒 ${escapeHtml(cls.time || "--:--")} (${cls.duration || 45}m) • ${escapeHtml(cls.topic || "")}
                </div>
              </div>
            </div>
            <div class="row-wrap">
              ${
                isDone
                  ? `<span class="badge badge-green">✓ ${t("statusDone")}</span>`
                  : `<button class="btn btn-sm btn-primary" data-start="${stu?.id || ""}">🎮 ${t("startClass")}</button>
                     <button class="btn btn-sm btn-soft" data-done="${cls.id}">✓ ${t("markDone")}</button>`
              }
            </div>
          </div>
        `;
        const startBtn = card.querySelector("[data-start]");
        if (startBtn) {
          startBtn.onclick = () => navigate("toolkit", { studentId: stu?.id });
        }
        const doneBtn = card.querySelector("[data-done]");
        if (doneBtn) {
          doneBtn.onclick = () => {
            store.updateClassStatus(cls.id, "done");
            showToast(t("sessionLoggedToast"));
          };
        }
        todayList.appendChild(card);
      });
  }

  const lowList = wrap.querySelector("#dashLowBalanceList");
  if (lowBalanceStudents.length === 0) {
    lowList.innerHTML = `<div class="card" style="color:var(--success)">✓ ${t("allBalancesOk")}</div>`;
  } else {
    lowBalanceStudents.forEach((stu) => {
      const rem = (stu.packageSessions || 0) - (stu.usedSessions || 0);
      const card = document.createElement("div");
      card.className = "card row-between";
      card.innerHTML = `
        <div class="row-wrap">
          <span style="font-size:1.5rem">${stu.avatarEmoji || "🌟"}</span>
          <div>
            <div style="font-weight:800">${escapeHtml(stu.name)}</div>
            <div style="font-size:0.82rem;color:var(--coral)">${rem} ${t("sessionsLeft")}</div>
          </div>
        </div>
        <button class="btn btn-sm btn-accent" data-report="${stu.id}">💬 ${t("sendParentReportBtn")}</button>
      `;
      card.querySelector("[data-report]").onclick = () =>
        navigate("reports", { studentId: stu.id, includeBalance: true });
      lowList.appendChild(card);
    });
  }

  return wrap;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
