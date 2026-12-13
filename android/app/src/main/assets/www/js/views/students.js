import { store } from "../store.js";
import { escapeHtml } from "./dashboard.js";

const WEEKDAYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"];

export function renderStudents({ t, params, navigate, showToast, openStudentModal, openModal }) {
  let activeTab = params?.tab === "schedule" ? "schedule" : "students";
  let searchQuery = "";

  const container = document.createElement("div");

  function render() {
    container.innerHTML = `
      <div class="seg-tabs">
        <button class="seg-tab ${activeTab === "students" ? "active" : ""}" data-tab="students">👧 ${t("studentsTab")}</button>
        <button class="seg-tab ${activeTab === "schedule" ? "active" : ""}" data-tab="schedule">📅 ${t("scheduleTab")}</button>
      </div>
      <div id="studentsTabContent"></div>
    `;

    container.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        render();
      };
    });

    const content = container.querySelector("#studentsTabContent");
    if (activeTab === "students") {
      renderStudentList(content);
    } else {
      renderScheduleList(content);
    }
  }

  function renderStudentList(root) {
    const students = store.state.students.filter((s) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (s.name || "").toLowerCase().includes(q) ||
        (s.parentName || "").toLowerCase().includes(q) ||
        (s.level || "").toLowerCase().includes(q)
      );
    });

    root.innerHTML = `
      <div class="row-between" style="margin-bottom:12px">
        <input class="input" id="studentSearch" style="flex:1;min-width:180px" placeholder="${t("searchStudents")}" value="${escapeHtml(searchQuery)}" />
        <button class="btn btn-primary" id="btnAddStudent">+ ${t("addStudent")}</button>
      </div>
      <div class="stack" id="studentCards"></div>
    `;

    const searchInput = root.querySelector("#studentSearch");
    searchInput.oninput = (e) => {
      searchQuery = e.target.value;
      const caret = searchInput.selectionStart;
      renderStudentCards(root.querySelector("#studentCards"));
      searchInput.focus();
      searchInput.setSelectionRange(caret, caret);
    };

    root.querySelector("#btnAddStudent").onclick = () => openStudentModal();
    renderStudentCards(root.querySelector("#studentCards"));
  }

  function renderStudentCards(listEl) {
    const q = searchQuery.trim().toLowerCase();
    const students = store.state.students.filter(
      (s) =>
        !q ||
        (s.name || "").toLowerCase().includes(q) ||
        (s.parentName || "").toLowerCase().includes(q) ||
        (s.level || "").toLowerCase().includes(q)
    );

    listEl.innerHTML = "";
    if (students.length === 0) {
      listEl.innerHTML = `<div class="card" style="color:var(--text-muted)">${t("noStudentsFound")}</div>`;
      return;
    }

    students.forEach((stu) => {
      const pkg = Math.max(1, Number(stu.packageSessions || 1));
      const used = Number(stu.usedSessions || 0);
      const rem = pkg - used;
      const pct = Math.min(100, Math.round((used / pkg) * 100));
      const isLow = rem <= 2;

      const card = document.createElement("div");
      card.className = "card student-card";
      card.innerHTML = `
        <div class="row-between">
          <div class="student-head">
            <div class="avatar-circle">${stu.avatarEmoji || "🌟"}</div>
            <div>
              <div style="font-weight:800;font-size:1.05rem">${escapeHtml(stu.name)}</div>
              <div style="font-size:0.82rem;color:var(--text-muted)">
                ${stu.age || ""} ${t("yearsOld")} • ${escapeHtml(stu.level || "")}
              </div>
              <div style="font-size:0.8rem;color:var(--text-muted)">
                👪 ${escapeHtml(stu.parentName || "-")} ${stu.parentPhone ? `• ${escapeHtml(stu.parentPhone)}` : ""}
              </div>
            </div>
          </div>
          <div class="row-wrap">
            <span class="badge badge-amber">⭐ ${stu.stars || 0}</span>
            <span class="badge ${isLow ? "badge-coral" : "badge-teal"}">${rem} ${t("sessionsLeft")}</span>
          </div>
        </div>

        <div>
          <div class="row-between" style="font-size:0.8rem;color:var(--text-muted);margin-bottom:4px">
            <span>${t("usedSessions")}: <span dir="ltr">${used} / ${pkg}</span></span>
            <span>${stu.tuitionAmount ? `${escapeHtml(stu.tuitionAmount)} ${escapeHtml(store.state.settings.currency)}` : ""}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${isLow ? "low" : ""}" style="width:${pct}%"></div>
          </div>
        </div>

        ${stu.notes ? `<div style="font-size:0.84rem;color:var(--text-muted);background:var(--surface-alt);padding:8px 10px;border-radius:10px">📝 ${escapeHtml(stu.notes)}</div>` : ""}

        <div class="row-wrap">
          <button class="btn btn-sm btn-primary" data-log="${stu.id}">✓ ${t("logSession")}</button>
          <button class="btn btn-sm btn-accent" data-renew="${stu.id}">💳 ${t("renewPackage")}</button>
          <button class="btn btn-sm btn-soft" data-addsched="${stu.id}">📅+ ${t("addScheduleShort")}</button>
          <button class="btn btn-sm btn-soft" data-report="${stu.id}">💬 ${t("sendParentReportBtn")}</button>
          <button class="btn btn-sm btn-soft" data-edit="${stu.id}">✏️</button>
          <button class="btn btn-sm btn-soft" style="color:var(--coral)" data-del="${stu.id}">🗑️</button>
        </div>
      `;

      card.querySelector("[data-log]").onclick = () => {
        store.logSessionForStudent(stu.id);
        showToast(t("sessionLoggedToast"));
      };

      card.querySelector("[data-renew]").onclick = () => {
        openRenewModal(stu);
      };

      card.querySelector("[data-addsched]").onclick = () => {
        openAddClassModal(stu.id);
      };

      card.querySelector("[data-report]").onclick = () => {
        navigate("reports", { studentId: stu.id });
      };

      card.querySelector("[data-edit]").onclick = () => openStudentModal(stu);

      card.querySelector("[data-del]").onclick = () => {
        if (confirm(t("confirmDeleteStudent"))) {
          store.deleteStudent(stu.id);
        }
      };

      listEl.appendChild(card);
    });
  }

  function openRenewModal(stu) {
    const form = document.createElement("div");
    form.innerHTML = `
      <h3 style="margin-top:0">💳 ${t("renewPackage")} — ${escapeHtml(stu.name)}</h3>
      <div class="field" style="margin-bottom:14px">
        <label>${t("renewSessionsCount")}</label>
        <input class="input" id="renewCount" type="number" min="1" max="100" value="8" />
      </div>
      <div class="row-wrap" style="justify-content:flex-end">
        <button class="btn btn-soft" id="renewCancel">${t("cancel")}</button>
        <button class="btn btn-primary" id="renewSave">${t("save")}</button>
      </div>
    `;
    const close = openModal(form);
    form.querySelector("#renewCancel").onclick = close;
    form.querySelector("#renewSave").onclick = () => {
      const count = parseInt(form.querySelector("#renewCount").value, 10) || 8;
      store.renewStudentPackage(stu.id, count);
      close();
      showToast(t("packageRenewedToast"));
    };
  }

  function renderScheduleList(root) {
    const { classes, students } = store.state;
    root.innerHTML = `
      <div class="row-between" style="margin-bottom:12px">
        <h3 class="section-title">${t("scheduleTab")}</h3>
        <button class="btn btn-primary" id="btnAddClass">+ ${t("addClassSession")}</button>
      </div>
      <div class="stack" id="scheduleCards"></div>
    `;

    root.querySelector("#btnAddClass").onclick = () => openAddClassModal();

    const listEl = root.querySelector("#scheduleCards");
    if (classes.length === 0) {
      listEl.innerHTML = `<div class="card" style="color:var(--text-muted)">${t("noClassesToday")}</div>`;
      return;
    }

    const sorted = classes.slice().sort((a, b) => {
      const da = WEEKDAYS.indexOf(a.day);
      const db = WEEKDAYS.indexOf(b.day);
      if (da !== db) return da - db;
      return (a.time || "").localeCompare(b.time || "");
    });

    sorted.forEach((cls) => {
      const stu = students.find((s) => s.id === cls.studentId);
      const statusBadge =
        cls.status === "done"
          ? `<span class="badge badge-green">✓ ${t("statusDone")}</span>`
          : cls.status === "cancelled"
          ? `<span class="badge badge-coral">${t("statusCancelled")}</span>`
          : `<span class="badge badge-indigo">${t("statusScheduled")}</span>`;

      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="row-between">
          <div>
            <div style="font-weight:800">${stu?.avatarEmoji || "📚"} ${escapeHtml(stu?.name || "-")}</div>
            <div style="font-size:0.84rem;color:var(--text-muted)">
              📅 ${t(cls.day || "sat")} • 🕒 ${escapeHtml(cls.time || "--:--")} (${cls.duration || 45}m)
            </div>
            ${cls.topic ? `<div style="font-size:0.86rem;margin-top:4px">📖 ${escapeHtml(cls.topic)}</div>` : ""}
            ${cls.homework ? `<div style="font-size:0.82rem;color:var(--text-muted)">🏠 ${escapeHtml(cls.homework)}</div>` : ""}
          </div>
          <div class="stack" style="align-items:flex-end">
            ${statusBadge}
            <div class="row-wrap">
              ${
                cls.status !== "done"
                  ? `<button class="btn btn-sm btn-primary" data-done="${cls.id}">✓ ${t("markDone")}</button>`
                  : ""
              }
              <button class="btn btn-sm btn-soft" style="color:var(--coral)" data-del="${cls.id}">🗑️</button>
            </div>
          </div>
        </div>
      `;

      const doneBtn = card.querySelector("[data-done]");
      if (doneBtn) {
        doneBtn.onclick = () => {
          store.updateClassStatus(cls.id, "done");
          showToast(t("sessionLoggedToast"));
        };
      }
      card.querySelector("[data-del]").onclick = () => store.deleteClassSession(cls.id);
      listEl.appendChild(card);
    });
  }

  function openAddClassModal(preselectStudentId = "") {
    const students = store.state.students;
    const selectedDays = new Set(["sat"]);
    const form = document.createElement("div");
    form.innerHTML = `
      <h3 style="margin-top:0">📅 ${t("addClassSession")}</h3>
      <div class="form-grid">
        <div class="field">
          <label>${t("selectStudent")}</label>
          <select class="select" id="clsStudent">
            ${students
              .map(
                (s) =>
                  `<option value="${s.id}" ${s.id === preselectStudentId ? "selected" : ""}>${escapeHtml(s.name)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="field">
          <label>${t("selectDaysHint")}</label>
          <div class="row-wrap" id="clsDaysPicker">
            ${WEEKDAYS.map(
              (d) => `<button type="button" class="chip-toggle ${selectedDays.has(d) ? "selected" : ""}" data-clsday="${d}">${t(d)}</button>`
            ).join("")}
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("time")}</label>
            <input class="input" id="clsTime" type="time" value="17:00" />
          </div>
          <div class="field">
            <label>${t("duration")}</label>
            <input class="input" id="clsDur" type="number" value="45" min="15" max="180" />
          </div>
        </div>
        <div class="field">
          <label>${t("topic")}</label>
          <input class="input" id="clsTopic" placeholder="e.g., Animals & Verbs" />
        </div>
        <div class="field">
          <label>${t("homework")}</label>
          <input class="input" id="clsHw" placeholder="e.g., Draw 3 animals" />
        </div>
      </div>
      <div class="row-wrap" style="justify-content:flex-end;margin-top:16px">
        <button class="btn btn-soft" id="clsCancel">${t("cancel")}</button>
        <button class="btn btn-primary" id="clsSave">${t("save")}</button>
      </div>
    `;
    form.querySelectorAll("[data-clsday]").forEach((btn) => {
      btn.onclick = () => {
        const d = btn.dataset.clsday;
        if (selectedDays.has(d)) selectedDays.delete(d);
        else selectedDays.add(d);
        btn.classList.toggle("selected", selectedDays.has(d));
      };
    });

    const close = openModal(form);
    form.querySelector("#clsCancel").onclick = close;
    form.querySelector("#clsSave").onclick = () => {
      const studentId = form.querySelector("#clsStudent").value;
      if (!studentId || selectedDays.size === 0) return;
      const time = form.querySelector("#clsTime").value;
      const duration = Number(form.querySelector("#clsDur").value) || 45;
      const topic = form.querySelector("#clsTopic").value.trim();
      const homework = form.querySelector("#clsHw").value.trim();
      store.addClassSessionsBulk(
        Array.from(selectedDays).map((day) => ({
          studentId,
          day,
          time,
          duration,
          topic,
          homework
        }))
      );
      close();
      showToast(t("sessionsAddedToast"));
    };
  }

  render();
  return container;
}
