import { store } from "../store.js";
import { escapeHtml } from "./dashboard.js";

const PERFORMANCE_TAGS = [
  { key: "tagGreatParticipation", fa: "مشارکت عالی در کلاس", en: "Great participation in class" },
  { key: "tagGoodPronunciation", fa: "تلفظ بسیار خوب کلمات", en: "Clear & accurate pronunciation" },
  { key: "tagHomeworkDone", fa: "انجام کامل تکلیف جلسه قبل", en: "Completed previous homework" },
  { key: "tagEnergetic", fa: "انرژی و روحیه بسیار خوب", en: "Cheerful and energetic today" },
  { key: "tagFocused", fa: "تمرکز و دقت بالا", en: "Very focused and attentive" },
  { key: "tagNeedsReview", fa: "نیاز به مرور بیشتر لغات جدید", en: "Needs a little extra review on new words" }
];

function normalizeWhatsAppPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("09") && digits.length === 11) {
    return "98" + digits.slice(1);
  }
  if (digits.startsWith("00")) return digits.slice(2);
  return digits;
}

export function renderReports({ t, params, showToast }) {
  const students = store.state.students;
  let studentId = params?.studentId || students[0]?.id || "";
  let reportLang = store.state.settings.lang === "en" ? "en" : "fa";
  let selectedTags = new Set(["tagGreatParticipation", "tagGoodPronunciation"]);
  let includeBalance = Boolean(params?.includeBalance);
  let learned = "";
  let homework = "";
  let extraNote = "";
  let customPreview = "";
  let userEditedPreview = false;
  let baleChats = [];
  let selectedBaleChat = "";
  let manualBaleChatId = "";
  let baleLoaded = false;

  function syncDefaultsFromStudent(stuId) {
    const recentClass = store.state.classes
      .filter((c) => c.studentId === stuId)
      .slice(-1)[0];
    learned = recentClass?.topic || "New vocabulary & speaking practice";
    homework = recentClass?.homework || "Review today's flashcards for 5 minutes";
    userEditedPreview = false;
  }

  if (studentId) syncDefaultsFromStudent(studentId);

  const container = document.createElement("div");

  function buildMessage() {
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return "";
    const parent = stu.parentName?.trim() || (reportLang === "en" ? "Parent" : "ولی گرامی");
    const kidName = stu.name;
    const rem = (stu.packageSessions || 0) - (stu.usedSessions || 0);
    const teacherName = store.state.settings.teacherName?.trim();
    const tagsList = PERFORMANCE_TAGS.filter((pt) => selectedTags.has(pt.key));

    if (reportLang === "fa") {
      const lines = [
        `سلام ${parent} عزیز 🌸`,
        `گزارش جلسه امروز کلاس زبان ${kidName}:`,
        ``,
        `📖 مطالب کار شده: ${learned || "-"}`,
        tagsList.length ? `🌟 نکات مثبت: ${tagsList.map((x) => x.fa).join("، ")}` : "",
        `⭐ مجموع ستاره‌های تشویقی: ${stu.stars || 0}`,
        homework ? `🏠 تکلیف جلسه بعد: ${homework}` : "",
        extraNote ? `📝 توضیح معلم: ${extraNote}` : "",
        includeBalance ? `📅 تعداد جلسات باقیمانده از بسته فعلی: ${rem} جلسه` : "",
        ``,
        `با تشکر از همراهی شما 🌷${teacherName ? `\n${teacherName}` : ""}`
      ];
      return lines.filter((l, i, arr) => l !== "" || (arr[i - 1] !== "" && i > 0)).join("\n");
    }

    if (reportLang === "en") {
      const lines = [
        `Hello ${parent} 🌸`,
        `Here is today's English class update for ${kidName}:`,
        ``,
        `📖 Today's Topic: ${learned || "-"}`,
        tagsList.length ? `🌟 Highlights: ${tagsList.map((x) => x.en).join(", ")}` : "",
        `⭐ Total Reward Stars: ${stu.stars || 0}`,
        homework ? `🏠 Homework: ${homework}` : "",
        extraNote ? `📝 Teacher's Note: ${extraNote}` : "",
        includeBalance ? `📅 Remaining sessions in package: ${rem}` : "",
        ``,
        `Thank you for your support! 🌷${teacherName ? `\n${teacherName}` : ""}`
      ];
      return lines.filter((l, i, arr) => l !== "" || (arr[i - 1] !== "" && i > 0)).join("\n");
    }

    // Bilingual
    const lines = [
      `سلام ${parent} عزیز / Hello ${parent} 🌸`,
      `گزارش کلاس امروز ${kidName}:`,
      `📖 Topic / موضوع: ${learned || "-"}`,
      tagsList.length ? `🌟 Highlights: ${tagsList.map((x) => x.fa).join("، ")}` : "",
      `⭐ Stars: ${stu.stars || 0}`,
      homework ? `🏠 Homework / تکلیف: ${homework}` : "",
      extraNote ? `📝 Note: ${extraNote}` : "",
      includeBalance ? `📅 Remaining sessions / جلسات باقیمانده: ${rem}` : "",
      `با تشکر / Thank you! 🌷`
    ];
    return lines.filter(Boolean).join("\n");
  }

  if (!baleLoaded) {
    const base = (store.state.settings.syncUrl || "").trim().replace(/\/+$/, "");
    fetch(`${base || "."}/api/bale/chats`, {
      headers: { "X-Sync-Pin": store.state.settings.syncPin || "" }
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        baleLoaded = true;
        if (d?.chats) {
          baleChats = d.chats;
          if (!selectedBaleChat && baleChats[0]) selectedBaleChat = String(baleChats[0].chat_id);
          render();
        }
      })
      .catch(() => {
        baleLoaded = true;
      });
  }

  function render() {
    const stu = students.find((s) => s.id === studentId);
    if (!userEditedPreview) customPreview = buildMessage();

    container.innerHTML = `
      <div class="card" style="margin-bottom:14px">
        <h3 style="margin-top:0">💬 ${t("reportsTitle")}</h3>
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("selectStudent")}</label>
            <select class="select" id="repStudent">
              ${students
                .map(
                  (s) =>
                    `<option value="${s.id}" ${s.id === studentId ? "selected" : ""}>${s.avatarEmoji || "🌟"} ${escapeHtml(s.name)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label>${t("reportLang")}</label>
            <div class="seg-tabs" style="margin:0">
              <button class="seg-tab ${reportLang === "fa" ? "active" : ""}" data-rlang="fa">${t("reportFa")}</button>
              <button class="seg-tab ${reportLang === "en" ? "active" : ""}" data-rlang="en">${t("reportEn")}</button>
              <button class="seg-tab ${reportLang === "bi" ? "active" : ""}" data-rlang="bi">${t("reportBilingual")}</button>
            </div>
          </div>
        </div>

        <div class="field" style="margin-top:12px">
          <label>${t("performanceTags")}</label>
          <div class="row-wrap">
            ${PERFORMANCE_TAGS.map(
              (pt) =>
                `<button class="chip-toggle ${selectedTags.has(pt.key) ? "selected" : ""}" data-tag="${pt.key}">${t(pt.key)}</button>`
            ).join("")}
          </div>
        </div>

        <div class="form-grid" style="margin-top:12px">
          <div class="field">
            <label>${t("learnedToday")}</label>
            <input class="input" id="repLearned" value="${escapeHtml(learned)}" />
          </div>
          <div class="field">
            <label>${t("homeworkForNext")}</label>
            <input class="input" id="repHw" value="${escapeHtml(homework)}" />
          </div>
          <div class="field">
            <label>${t("teacherExtraNote")}</label>
            <input class="input" id="repExtra" value="${escapeHtml(extraNote)}" />
          </div>
          <label class="row-wrap" style="cursor:pointer;font-size:0.88rem;font-weight:700">
            <input type="checkbox" id="repBalance" ${includeBalance ? "checked" : ""} />
            ${t("includeBalance")}
          </label>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="field">
          <label>${t("generatedMessage")}</label>
          <textarea class="textarea" id="repPreview" style="min-height:190px">${escapeHtml(customPreview)}</textarea>
        </div>
        <div class="row-wrap" style="margin-top:12px">
          <button class="btn btn-primary" id="btnCopyReport">📋 ${t("copyMessage")}</button>
          <button class="btn btn-whatsapp" id="btnWhatsApp">💬 ${t("sendWhatsApp")}</button>
          <button class="btn btn-soft" id="btnShareReport">📤 ${t("shareMessage")}</button>
        </div>
      </div>

      <div class="card">
        <h4 style="margin-top:0">📨 ${t("baleSendTitle")}</h4>
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("baleChatLabel")}</label>
            <select class="select" id="repBaleSelect">
              <option value="">--</option>
              ${baleChats
                .map(
                  (c) =>
                    `<option value="${c.chat_id}" ${String(selectedBaleChat) === String(c.chat_id) ? "selected" : ""}>💬 ${escapeHtml(c.title)} (${c.chat_id})</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label>${t("baleManualChatId")}</label>
            <input class="input" id="repBaleManual" dir="ltr" placeholder="e.g. 123456789" value="${escapeHtml(manualBaleChatId)}" />
          </div>
        </div>
        ${
          baleChats.length === 0
            ? `<div style="font-size:0.8rem;color:var(--text-muted);margin-top:6px">${t("baleNoChatsHint")}</div>`
            : ""
        }
        <div style="margin-top:10px">
          <button class="btn btn-secondary" id="btnSendBale">📨 ${t("baleSendBtn")}</button>
        </div>
      </div>
    `;

    container.querySelector("#repStudent").onchange = (e) => {
      studentId = e.target.value;
      syncDefaultsFromStudent(studentId);
      render();
    };

    container.querySelectorAll("[data-rlang]").forEach((b) => {
      b.onclick = () => {
        reportLang = b.dataset.rlang;
        userEditedPreview = false;
        render();
      };
    });

    container.querySelectorAll("[data-tag]").forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.tag;
        if (selectedTags.has(key)) selectedTags.delete(key);
        else selectedTags.add(key);
        userEditedPreview = false;
        render();
      };
    });

    const previewEl = container.querySelector("#repPreview");
    const refreshPreview = () => {
      userEditedPreview = false;
      customPreview = buildMessage();
      previewEl.value = customPreview;
    };

    container.querySelector("#repLearned").oninput = (e) => {
      learned = e.target.value;
      refreshPreview();
    };
    container.querySelector("#repHw").oninput = (e) => {
      homework = e.target.value;
      refreshPreview();
    };
    container.querySelector("#repExtra").oninput = (e) => {
      extraNote = e.target.value;
      refreshPreview();
    };
    container.querySelector("#repBalance").onchange = (e) => {
      includeBalance = e.target.checked;
      refreshPreview();
    };

    previewEl.oninput = (e) => {
      userEditedPreview = true;
      customPreview = e.target.value;
    };

    container.querySelector("#btnCopyReport").onclick = async () => {
      await navigator.clipboard?.writeText(previewEl.value);
      showToast(t("copiedToast"));
    };

    container.querySelector("#btnWhatsApp").onclick = () => {
      const phone = normalizeWhatsAppPhone(stu?.parentPhone);
      const text = encodeURIComponent(previewEl.value);
      const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
      window.open(url, "_blank", "noopener");
    };

    container.querySelector("#btnShareReport").onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({ text: previewEl.value });
        } catch {
          // User cancelled share sheet
        }
      } else {
        await navigator.clipboard?.writeText(previewEl.value);
        showToast(t("copiedToast"));
      }
    };

    container.querySelector("#repBaleSelect").onchange = (e) => {
      selectedBaleChat = e.target.value;
    };
    container.querySelector("#repBaleManual").oninput = (e) => {
      manualBaleChatId = e.target.value;
    };
    container.querySelector("#btnSendBale").onclick = async () => {
      const targetChat = manualBaleChatId.trim() || selectedBaleChat;
      if (!targetChat) {
        showToast(t("baleNoChatsHint"));
        return;
      }
      try {
        let sent = false;
        try {
          const res = await fetch("./api/bale/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chatId: targetChat, text: previewEl.value })
          });
          if (res.ok) sent = true;
        } catch {
          // Try direct Bale API fallback if token is set in Settings
        }
        if (!sent) {
          const tok = (store.state.settings.baleToken || "").trim();
          if (!tok) throw new Error("توکن بله در تنظیمات وارد نشده یا سرور بسته است.");
          const bRes = await fetch(`https://tapi.bale.ai/bot${tok}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: targetChat, text: previewEl.value })
          });
          if (!bRes.ok) throw new Error("Bale send error");
        }
        showToast(t("baleSentToast"));
      } catch (err) {
        showToast(err.message);
      }
    };
  }

  render();
  return container;
}
