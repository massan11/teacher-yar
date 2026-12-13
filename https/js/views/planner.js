import { store } from "../store.js";
import { escapeHtml } from "./dashboard.js";

const PRESET_TOPICS = [
  {
    key: "animals",
    label: "🦁 Animals",
    vocab: [
      "Lion (شیر) — It's a big lion!",
      "Elephant (فیل) — The elephant has a long nose.",
      "Rabbit (خرگوش) — A rabbit can jump!",
      "Penguin (پنگوئن) — Penguins love cold water.",
      "Giraffe (زرافه) — The giraffe is very tall!"
    ],
    warmup: "Show 2-second peeks of animal emojis on screen and ask 'What's this?' + make animal sounds together.",
    activity: "Play 'Can you guess?' mime game: Teacher or student acts like an animal on webcam; the other guesses 'Are you a monkey?'",
    quiz: [
      "1. Which animal has a very long neck? (Giraffe)",
      "2. Can a rabbit jump? (Yes, it can!)",
      "3. Say two animals that live in water!"
    ],
    homework: "Draw your favorite animal, write its English name, and send a 20-second voice note saying: 'My favorite animal is ... It can ...'"
  },
  {
    key: "food",
    label: "🍓 Food & Drinks",
    vocab: [
      "Apple (سیب) — I like red apples.",
      "Banana (موز) — Monkeys love bananas!",
      "Pizza (پیتزا) — Yummy pizza!",
      "Milk (شیر) — Drink your milk.",
      "Ice Cream (بستنی) — Do you like ice cream?"
    ],
    warmup: "Thumbs Up / Thumbs Down game: Teacher shows food flashcards and asks 'Do you like ...?' Student answers 'Yes, I do!' or 'No, I don't!'",
    activity: "Virtual Picnic / Restaurant role-play: Student is the chef and teacher orders 3 foods using 'Can I have ..., please?'",
    quiz: [
      "1. Name 2 yellow foods! (Banana, Lemon/Cheese)",
      "2. Answer: Do you like pizza? (Yes, I do / No, I don't)",
      "3. Spell A-P-P-L-E!"
    ],
    homework: "Take a photo of 2 healthy foods in your kitchen and tell us their English names in a short voice message."
  },
  {
    key: "colors",
    label: "🎨 Colors & Shapes",
    vocab: [
      "Red (قرمز) — Show me something red!",
      "Blue (آبی) — The sky is blue.",
      "Yellow (زرد) — A yellow star!",
      "Circle (دایره) — Draw a circle in the air.",
      "Star (ستاره) — Twinkle, twinkle little star!"
    ],
    warmup: "Color Scavenger Hunt (30s timer): 'Find something BLUE in your room and show it to the camera!'",
    activity: "Spin the Wheel with colors + shapes; student draws a quick picture on paper/whiteboard (e.g., 'a green circle').",
    quiz: [
      "1. What color is a banana? (Yellow)",
      "2. Draw a triangle in the air!",
      "3. What's your favorite color?"
    ],
    homework: "Color a rainbow and label 4 colors in English."
  },
  {
    key: "feelings",
    label: "😊 Feelings",
    vocab: [
      "Happy (خوشحال) — I am happy today!",
      "Sad (ناراحت) — Don't be sad.",
      "Sleepy (خواب‌آلود) — Yawn! I'm sleepy.",
      "Excited (هیجان‌زده) — I'm excited for games!",
      "Hungry (گرسنه) — I'm hungry for pizza!"
    ],
    warmup: "Mirror Faces: Teacher makes a silly face on webcam and asks 'How am I feeling?'",
    activity: "Emotion Charades + 'How are you today?' chant with clapping rhythm.",
    quiz: [
      "1. Make a 'surprised' face!",
      "2. When you want to eat food, you are... (Hungry)",
      "3. Ask the teacher: 'How are you today?'"
    ],
    homework: "Draw 3 emoji faces (Happy, Sleepy, Excited) and write the word under each."
  },
  {
    key: "actions",
    label: "🏃 Action Verbs",
    vocab: [
      "Jump (پریدن) — Jump 3 times!",
      "Clap (دست زدن) — Clap your hands!",
      "Run (دویدن) — Run in place!",
      "Swim (شنا کردن) — Swim like a fish!",
      "Dance (رقصیدن) — Let's dance!"
    ],
    warmup: "Simon Says ('Teacher Says'): 'Teacher says clap your hands!' (TPR movement warm-up).",
    activity: "Spin the Action Wheel + Flashcard Speed Challenge using the 30-second timer.",
    quiz: [
      "1. Show me 'Swim'!",
      "2. Can you jump? (Yes, I can!)",
      "3. Say 3 action words in 5 seconds!"
    ],
    homework: "Play 'Teacher Says' with your mom or dad for 2 minutes using Jump, Clap, and Dance!"
  }
];

function buildOfflineLesson({ topic, ageGroup, duration, esaType = "straight_arrow" }) {
  const q = (topic || "").toLowerCase();
  const match = PRESET_TOPICS.find(
    (p) => q.includes(p.key) || p.label.toLowerCase().includes(q)
  );

  const safeTopic = topic?.trim() || "Everyday English Fun";
  const vocabList = match
    ? match.vocab
    : [
        `${safeTopic} Word 1 — Practice pronunciation & gesture`,
        `${safeTopic} Word 2 — Use in 'It is a ...'`,
        `${safeTopic} Word 3 — Ask 'Do you like ...?'`,
        `${safeTopic} Word 4 — Play quick Memory Match`,
        `${safeTopic} Word 5 — Mini drawing challenge`
      ];

  const engageHook = match
    ? match.warmup
    : `Hello Song + 2-minute webcam scavenger hunt or mystery box clue related to "${safeTopic}".`;

  const activateTask = match
    ? match.activity
    : `Communicative Role-Play & Spin-the-Wheel speaking game tailored for ages ${ageGroup}. Child creates free sentences using "${safeTopic}"!`;

  const studyCheck = match
    ? match.quiz
    : [
        `• Choral & individual pronunciation drill + 3D Flashcards`,
        `• Quick comprehension check: 'It is a ...' / 'I like ...'`
      ];

  const homework = match
    ? match.homework
    : `Draw 2 pictures about "${safeTopic}", label them in English, and send a 20-second voice note using them in full sentences.`;

  const engageMin = Math.max(5, Math.round(duration * 0.2));
  const studyMin = Math.round(duration * 0.4);
  const activateMin = Math.max(10, duration - engageMin - studyMin);

  const esaLabels = {
    straight_arrow: "Straight Arrow (E → S → A)",
    boomerang: "Boomerang (E → A → S → A)",
    patchwork: "Patchwork (Flexible E-A-S-A)"
  };
  const patternName = esaLabels[esaType] || esaLabels.straight_arrow;

  const engageText =
    esaType === "boomerang"
      ? `[${engageMin} min] ${engageHook}\n• Diagnostic Mini-Activate: Ask child what words they already know about "${safeTopic}" before teaching!`
      : `[${engageMin} min] ${engageHook}`;

  const studyText = `[${studyMin} min] Target Vocabulary & Controlled Practice:\n• ${vocabList.join("\n• ")}\n\nPronunciation & Drilling:\n${studyCheck.join("\n")}`;

  const activateText =
    esaType === "patchwork"
      ? `[${activateMin} min] ${activateTask}\n• Mini-cycle: Switch between quick 2-min Flashcard checks and free mini-dialogues!`
      : `[${activateMin} min] ${activateTask}\n• Award 1⭐ for each creative sentence!`;

  return {
    title: `${safeTopic} (${ageGroup} yrs • ${duration} min • ${patternName})`,
    esaPattern: patternName,
    engage: engageText,
    study: studyText,
    activate: activateText,
    homework
  };
}

async function generateWithAI({ topic, ageGroup, duration, esaType = "straight_arrow" }) {
  // 1. Prefer local smart server endpoint (uses configured .env Gemini key securely)
  try {
    const serverRes = await fetch("./api/ai/lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, ageGroup, duration, esaType })
    });
    if (serverRes.ok) {
      const data = await serverRes.json();
      if (data?.plan) return { fallback: false, plan: data.plan };
    }
  } catch {
    // Fall through to optional client key or offline fallback
  }

  const { aiProvider, aiApiKey } = store.state.settings;
  if (!aiApiKey || aiProvider === "none") {
    return { fallback: true, plan: buildOfflineLesson({ topic, ageGroup, duration, esaType }) };
  }

  const prompt = `Create a fun, practical online 1-on-1 kids ESL lesson plan strictly structured by the ESA methodology (${esaType}).
Topic: ${topic}
Age group: ${ageGroup} years old
Duration: ${duration} minutes
Return strictly valid JSON with keys: title, esaPattern, engage, study, activate, homework (with Persian meanings in parentheses for target vocab words).`;

  if (aiProvider === "gemini") {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": aiApiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );
    if (!res.ok) throw new Error(`Gemini error ${res.status}`);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    return { fallback: false, plan: JSON.parse(raw) };
  }

  if (aiProvider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiApiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }]
      })
    });
    if (!res.ok) throw new Error(`OpenAI error ${res.status}`);
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || "{}";
    return { fallback: false, plan: JSON.parse(raw) };
  }

  return { fallback: true, plan: buildOfflineLesson({ topic, ageGroup, duration, esaType }) };
}

async function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || "");
      const idx = res.indexOf(",");
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function todayJalaliFa() {
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      day: "numeric",
      month: "long"
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString("fa-IR");
  }
}

function formatTeacherReport(analysis, sessionLabel = "", termName = "") {
  const sess = (sessionLabel || analysis.sessionLabel || "جلسه جدید").trim();
  const term = (termName || analysis.termName || "SM_S").trim();
  const dateFa = (analysis.dateFa || todayJalaliFa()).trim();

  const vocabItems = Array.isArray(analysis.vocabulary) ? analysis.vocabulary : [];
  let vocabLines = vocabItems
    .map((v) => String(v?.word || "").trim())
    .filter(Boolean)
    .join("\n");
  if (!vocabLines && analysis.vocabLines) {
    vocabLines = String(analysis.vocabLines).trim();
  }

  const greetings = String(analysis.greetingsBlock || "").trim();
  const grammar = String(analysis.grammarBlock || "").trim();
  const hwMain = String(analysis.homeworkMain || analysis.homeworkKids || "").trim();
  const hwEx = String(analysis.homeworkExample || "").trim();
  const phonics = String(analysis.phonicsPractice || "").trim();

  const parts = [
    "💫سلام وقت بخیر💫",
    "",
    "📚 خلاصه جلسه:",
    `✅ ${sess}`,
    "",
    `🟥 ترم : ${term}`,
    "",
    `تاریخ: ${dateFa}`
  ];
  if (vocabLines) parts.push("", "🟩 Vocabulary:", "", vocabLines);
  if (greetings) parts.push("", "🟩 Greetings:", "", greetings);
  if (grammar) parts.push("", "🟩 Grammar:", "", grammar);

  parts.push("", "⭕تکلیف :");
  if (hwMain) parts.push("", `🌸 ${hwMain}`);
  if (hwEx) parts.push("", ` ${hwEx}`);
  if (phonics) parts.push("", `🟩 ${phonics}`);

  parts.push("", "🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸✨🌸");
  return parts.join("\n");
}

async function analyzeAudioDirectWithGemini({
  blob,
  filename,
  studentName,
  ageGroup,
  extraContext,
  sessionLabel,
  termName
}) {
  const apiKey = (store.state.settings.aiApiKey || "").trim();
  if (!apiKey) {
    throw new Error("کلید Gemini در تنظیمات (⚙️) وارد نشده یا سرور تیچریار بسته است.");
  }
  const b64 = await blobToBase64(blob);
  const mime = blob.type || (filename.endsWith(".mp3") ? "audio/mpeg" : filename.endsWith(".wav") ? "audio/wav" : "audio/ogg");
  const prompt = `You are an expert assistant for an Iranian online English teacher who teaches kids (ages ${ageGroup}) using the ESA (Engage - Study - Activate) methodology.
Student: ${studentName || "-"}. Session label: ${sessionLabel || "-"}. Term: ${termName || "-"}. Note: ${extraContext || "-"}.
Listen to this class audio (English/Persian) and return STRICTLY valid JSON for the teacher's post-class report template:
{
  "sessionLabel": "شماره یا عنوان جلسه به فارسی (مثلاً: جلسه دهم)",
  "termName": "نام ترم مثل SM_S",
  "summaryFa": "خلاصه کوتاه جلسه به فارسی",
  "topicsCovered": "موضوعات کار شده",
  "esaNotes": "ارزیابی مراحل ESA به فارسی",
  "vocabulary": [{"word": "Leg", "meaning": "پا", "emoji": "🦵", "phonetic": "/leɡ/"}],
  "greetingsBlock": "مکالمه کوتاه سلام و احوالپرسی کار شده در کلاس (A: ... / B: ...)",
  "grammarBlock": "جملات نمونه و سوال‌و‌جواب گرامری کار شده در کلاس",
  "mistakesOrFocus": "نکات تمرینی مرحله Study به فارسی",
  "homeworkMain": "دستورالعمل تکلیف مرحله Activate به فارسی",
  "homeworkExample": "۲ تا ۳ خط نمونه انگلیسی برای انجام تکلیف",
  "phonicsPractice": "تمرین فونیکس / صدای حروف به فارسی (مثلاً: تمرین *صدای* حروف از حرف Aa تا حرف Ff)",
  "parentMessageEn": "Warm concise parent message in English"
}`;

  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inlineData: { mimeType: mime, data: b64 } },
              { text: prompt }
            ]
          }
        ],
        generationConfig: { responseMimeType: "application/json" }
      })
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 120)}`);
  }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
  const result = JSON.parse(raw);
  const formatted = formatTeacherReport(result, sessionLabel, termName);
  result.formattedReport = formatted;
  result.parentMessageFa = formatted;
  result.homeworkKids = [result.homeworkMain, result.homeworkExample, result.phonicsPractice]
    .filter(Boolean)
    .join("\n");
  return result;
}

const plannerState = {
  subTab: "voice",
  ageGroup: "5-7",
  duration: 45,
  esaType: "straight_arrow",
  topic: "Animals",
  currentPlan: buildOfflineLesson({ topic: "Animals", ageGroup: "5-7", duration: 45, esaType: "straight_arrow" }),
  isLoading: false,
  // Voice studio state
  voiceStudentId: "",
  voiceSessionLabel: "",
  voiceTermName: "",
  voiceExtra: "",
  selectedFile: null,
  recordedBlob: null,
  isRecording: false,
  mediaRecorder: null,
  recordingChunks: [],
  analyzingVoice: false,
  voiceHistory: [],
  baleChats: [],
  sendToBaleChatId: "",
  historyLoaded: false
};

export function renderPlanner({ t, params, showToast }) {
  if (params?.subTab) plannerState.subTab = params.subTab;
  if (!plannerState.voiceStudentId && store.state.students[0]) {
    plannerState.voiceStudentId = store.state.students[0].id;
  }

  const container = document.createElement("div");

  function formatPlanAsText(p) {
    const engage = p.engage || p.warmup || "";
    const study = p.study || p.vocab || "";
    const activate = p.activate || p.activity || "";
    return `${p.title}\n\n1️⃣ ${t("esaEngage")}:\n${engage}\n\n2️⃣ ${t("esaStudy")}:\n${study}\n\n3️⃣ ${t("esaActivate")}:\n${activate}\n\n🏠 ${t("homeworkSection")}:\n${p.homework}`;
  }

  async function fetchServerVoiceData() {
    try {
      const base = (store.state.settings.syncUrl || "").trim().replace(/\/+$/, "");
      const hdrs = { "X-Sync-Pin": store.state.settings.syncPin || "" };
      const [histRes, chatsRes] = await Promise.all([
        fetch(`${base || "."}/api/voice-homeworks`, { headers: hdrs }),
        fetch(`${base || "."}/api/bale/chats`, { headers: hdrs })
      ]);
      if (histRes.ok) {
        const h = await histRes.json();
        plannerState.voiceHistory = h.items || [];
      }
      if (chatsRes.ok) {
        const c = await chatsRes.json();
        plannerState.baleChats = c.chats || [];
      }
      plannerState.historyLoaded = true;
      render();
    } catch {
      plannerState.historyLoaded = true;
    }
  }

  if (!plannerState.historyLoaded) {
    fetchServerVoiceData();
  }

  function render() {
    container.innerHTML = `
      <div class="seg-tabs">
        <button class="seg-tab ${plannerState.subTab === "voice" ? "active" : ""}" data-ptab="voice">🎙️ ${t("voiceHomeworkTab")}</button>
        <button class="seg-tab ${plannerState.subTab === "plan" ? "active" : ""}" data-ptab="plan">✨ ${t("lessonPlanTab")}</button>
      </div>
      <div id="plannerBody"></div>
    `;

    container.querySelectorAll("[data-ptab]").forEach((btn) => {
      btn.onclick = () => {
        plannerState.subTab = btn.dataset.ptab;
        render();
      };
    });

    const body = container.querySelector("#plannerBody");
    if (plannerState.subTab === "voice") renderVoiceStudio(body);
    else renderLessonPlanner(body);
  }

  function getCombinedHistory() {
    const serverIds = new Set(plannerState.voiceHistory.map((x) => x.id));
    const localOnly = (store.state.localVoiceHistory || []).filter((x) => !serverIds.has(x.id));
    return [...plannerState.voiceHistory, ...localOnly];
  }

  function renderVoiceStudio(root) {
    const students = store.state.students;
    const activeStu = students.find((s) => s.id === plannerState.voiceStudentId);
    const hasAudioReady = Boolean(plannerState.selectedFile || plannerState.recordedBlob);
    const readyLabel = plannerState.selectedFile
      ? plannerState.selectedFile.name
      : plannerState.recordedBlob
      ? "recorded-class.webm"
      : "";
    const allHistory = getCombinedHistory();

    root.innerHTML = `
      <div class="card" style="margin-bottom:14px">
        <h3 style="margin-top:0">🎙️ ${t("voiceStudioTitle")}</h3>
        <p style="color:var(--text-muted);font-size:0.88rem;margin-top:0">${t("voiceStudioHint")}</p>

        <div class="form-grid form-grid-2" style="margin-bottom:12px">
          <div class="field">
            <label>${t("selectStudent")}</label>
            <select class="select" id="voiceStuSelect">
              ${students
                .map(
                  (s) =>
                    `<option value="${s.id}" ${s.id === plannerState.voiceStudentId ? "selected" : ""}>${s.avatarEmoji || "🌟"} ${escapeHtml(s.name)} (${s.age || 7} ${t("yearsOld")})</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label>${t("sendToBaleOptional")}</label>
            <select class="select" id="voiceBaleChat">
              <option value="">${t("noneOption")}</option>
              ${plannerState.baleChats
                .map(
                  (c) =>
                    `<option value="${c.chat_id}" ${String(plannerState.sendToBaleChatId) === String(c.chat_id) ? "selected" : ""}>💬 ${escapeHtml(c.title)} (${c.chat_id})</option>`
                )
                .join("")}
            </select>
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-bottom:12px">
          <div class="field">
            <label>${t("sessionLabelInput")}</label>
            <input class="input" id="voiceSessionInput" placeholder="مثلاً: جلسه دهم" value="${escapeHtml(plannerState.voiceSessionLabel)}" />
          </div>
          <div class="field">
            <label>${t("termNameInput")}</label>
            <input class="input" id="voiceTermInput" placeholder="${escapeHtml(activeStu?.level || "SM_S")}" value="${escapeHtml(plannerState.voiceTermName || activeStu?.level || "")}" />
          </div>
        </div>

        <div class="field" style="margin-bottom:12px">
          <input class="input" id="voiceExtraInput" placeholder="${t("extraNotePlaceholder")}" value="${escapeHtml(plannerState.voiceExtra)}" />
        </div>

        <div class="row-wrap" style="margin-bottom:12px">
          <label class="btn btn-soft" style="cursor:pointer">
            📁 ${t("uploadAudioFile")}
            <input type="file" id="voiceFileInput" accept="audio/*,.ogg,.oga,.mp3,.wav,.m4a,.webm" style="display:none" />
          </label>
          <button class="btn ${plannerState.isRecording ? "btn-coral" : "btn-accent"}" id="btnRecordMic">
            ${plannerState.isRecording ? `⏹ ${t("stopRecording")}` : `🎤 ${t("recordMic")}`}
          </button>
          ${readyLabel ? `<span class="badge badge-teal">🎵 ${escapeHtml(readyLabel)}</span>` : ""}
        </div>

        <button class="btn btn-primary" id="btnAnalyzeVoice" ${!hasAudioReady || plannerState.analyzingVoice ? "disabled" : ""}>
          🧠 ${plannerState.analyzingVoice ? t("analyzingVoice") : t("analyzeVoiceBtn")}
        </button>
      </div>

      <div class="section-header">
        <h3 class="section-title">🎧 ${t("voiceHistoryTitle")} (${allHistory.length})</h3>
        <button class="btn btn-sm btn-soft" id="btnRefreshVoice">🔄 ${t("refreshList")}</button>
      </div>
      <div class="stack" id="voiceHistoryList"></div>
    `;

    root.querySelector("#voiceStuSelect").onchange = (e) => {
      plannerState.voiceStudentId = e.target.value;
      const stu = students.find((s) => s.id === plannerState.voiceStudentId);
      if (stu) {
        plannerState.voiceTermName = stu.level || "";
      }
      render();
    };
    root.querySelector("#voiceBaleChat").onchange = (e) => {
      plannerState.sendToBaleChatId = e.target.value;
    };
    root.querySelector("#voiceSessionInput").oninput = (e) => {
      plannerState.voiceSessionLabel = e.target.value;
    };
    root.querySelector("#voiceTermInput").oninput = (e) => {
      plannerState.voiceTermName = e.target.value;
    };
    root.querySelector("#voiceExtraInput").oninput = (e) => {
      plannerState.voiceExtra = e.target.value;
    };

    root.querySelector("#voiceFileInput").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      plannerState.selectedFile = f;
      plannerState.recordedBlob = null;
      render();
    };

    root.querySelector("#btnRecordMic").onclick = async () => {
      if (plannerState.isRecording && plannerState.mediaRecorder) {
        plannerState.mediaRecorder.stop();
        plannerState.isRecording = false;
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        plannerState.recordingChunks = [];
        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) plannerState.recordingChunks.push(ev.data);
        };
        rec.onstop = () => {
          plannerState.recordedBlob = new Blob(plannerState.recordingChunks, {
            type: rec.mimeType || "audio/webm"
          });
          plannerState.selectedFile = null;
          stream.getTracks().forEach((tr) => tr.stop());
          render();
        };
        rec.start();
        plannerState.mediaRecorder = rec;
        plannerState.isRecording = true;
        render();
      } catch (err) {
        showToast(err.message || "Microphone error");
      }
    };

    root.querySelector("#btnAnalyzeVoice").onclick = async () => {
      const audioBlob = plannerState.selectedFile || plannerState.recordedBlob;
      if (!audioBlob) return;
      const filename = plannerState.selectedFile ? plannerState.selectedFile.name : "class-recording.webm";
      plannerState.analyzingVoice = true;
      render();
      try {
        let analyzedResult = null;
        let baleSent = false;

        try {
          const fd = new FormData();
          fd.append("file", audioBlob, filename);
          fd.append("studentName", activeStu?.name || "");
          fd.append("ageGroup", String(activeStu?.age || "5-12"));
          fd.append("extraContext", plannerState.voiceExtra);
          fd.append("sessionLabel", plannerState.voiceSessionLabel);
          fd.append("termName", plannerState.voiceTermName || activeStu?.level || "");
          fd.append("sendToBaleChatId", plannerState.sendToBaleChatId);

          const res = await fetch("./api/ai/analyze-audio", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.detail || "Server error");
          analyzedResult = data.result;
          baleSent = Boolean(data.baleSent);
        } catch (serverErr) {
          // Fallback directly to Gemini API from browser/mobile (works even without PC server!)
          const direct = await analyzeAudioDirectWithGemini({
            blob: audioBlob,
            filename,
            studentName: activeStu?.name || "",
            ageGroup: String(activeStu?.age || "5-12"),
            extraContext: plannerState.voiceExtra,
            sessionLabel: plannerState.voiceSessionLabel,
            termName: plannerState.voiceTermName || activeStu?.level || ""
          });
          analyzedResult = store.saveLocalVoice({
            source: "mobile",
            studentName: activeStu?.name || "کلاس زبان",
            filename,
            ...direct
          });
        }

        if (analyzedResult && !plannerState.voiceHistory.some((x) => x.id === analyzedResult.id)) {
          plannerState.voiceHistory.unshift(analyzedResult);
        }
        plannerState.selectedFile = null;
        plannerState.recordedBlob = null;
        if (baleSent) showToast(t("baleSentToast"));
      } catch (err) {
        showToast(err.message || "Error");
      } finally {
        plannerState.analyzingVoice = false;
        render();
      }
    };

    root.querySelector("#btnRefreshVoice").onclick = fetchServerVoiceData;

    const listEl = root.querySelector("#voiceHistoryList");
    if (allHistory.length === 0) {
      listEl.innerHTML = `<div class="card" style="color:var(--text-muted)">${t("noVoiceHistory")}</div>`;
      return;
    }

    allHistory.forEach((item) => {
      const card = document.createElement("div");
      card.className = "card stack";
      const vocab = Array.isArray(item.vocabulary) ? item.vocabulary : [];
      const srcBadge =
        item.source === "bale"
          ? `<span class="badge badge-indigo">💬 Bale</span>`
          : `<span class="badge badge-teal">🌐 Web</span>`;

      card.innerHTML = `
        <div class="row-between">
          <div style="font-weight:800">🎙️ ${escapeHtml(item.studentName || "-")}</div>
          <div class="row-wrap">
            ${srcBadge}
            <span style="font-size:0.76rem;color:var(--text-muted)" dir="ltr">${escapeHtml((item.createdAt || "").replace("T", " "))}</span>
          </div>
        </div>

        <div style="background:var(--surface-alt);padding:10px 12px;border-radius:12px">
          <strong>📖 ${t("summaryLabel")}:</strong>
          <div class="lesson-output">${escapeHtml(item.summaryFa || "")}</div>
        </div>

        ${
          item.esaNotes
            ? `<div style="background:var(--secondary-soft);padding:10px 12px;border-radius:12px">
                 <strong>🧭 ${t("esaNotesLabel")}:</strong>
                 <div class="lesson-output">${escapeHtml(item.esaNotes)}</div>
               </div>`
            : ""
        }

        ${
          item.mistakesOrFocus
            ? `<div style="background:var(--surface-alt);padding:10px 12px;border-radius:12px">
                 <strong>🎯 ${t("focusLabel")}:</strong>
                 <div class="lesson-output">${escapeHtml(item.mistakesOrFocus)}</div>
               </div>`
            : ""
        }

        ${
          vocab.length
            ? `<div>
                 <div class="row-between" style="margin-bottom:6px">
                   <strong>🔤 ${t("extractedVocab")}:</strong>
                   <button class="btn btn-sm btn-secondary" data-addcards="${item.id}">🃏 + ${t("addVocabToCards")}</button>
                 </div>
                 <div class="row-wrap">
                   ${vocab
                     .map(
                       (v) =>
                         `<span class="badge badge-amber">${escapeHtml(v.emoji || "📘")} <span dir="ltr">${escapeHtml(v.word)}</span> (${escapeHtml(v.meaning)})</span>`
                     )
                     .join("")}
                 </div>
               </div>`
            : ""
        }

        ${
          item.formattedReport || item.parentMessageFa
            ? `<div style="background:var(--success-soft);padding:12px;border-radius:12px">
                 <strong>📩 ${t("formattedReportTitle")}:</strong>
                 <div class="lesson-output" style="margin-top:6px">${escapeHtml(item.formattedReport || item.parentMessageFa)}</div>
                 <div class="row-wrap" style="margin-top:8px">
                   <button class="btn btn-sm btn-primary" data-copy="${item.id}">📋 ${t("copyMessage")}</button>
                   ${
                     plannerState.baleChats.length
                       ? `<button class="btn btn-sm btn-secondary" data-balesend="${item.id}">💬 ${t("baleSendBtn")}</button>`
                       : ""
                   }
                 </div>
               </div>`
            : `<div style="background:var(--accent-soft);padding:12px;border-radius:12px">
                 <strong>🏠 ${t("homeworkSection")}:</strong>
                 <div class="lesson-output">${escapeHtml(item.homeworkKids || "")}</div>
               </div>`
        }
      `;

      const addCardsBtn = card.querySelector("[data-addcards]");
      if (addCardsBtn) {
        addCardsBtn.onclick = () => {
          store.addDeck({
            titleFa: `${item.studentName || "کلاس"} (${(item.createdAt || "").slice(0, 10)})`,
            titleEn: `${item.studentName || "Class"} Vocab`,
            emoji: "🎙️",
            cards: vocab.map((v) => ({
              word: v.word || "",
              meaning: v.meaning || "",
              emoji: v.emoji || "📘",
              phonetic: v.phonetic || ""
            }))
          });
          showToast(t("vocabAddedToast"));
        };
      }

      const copyBtn = card.querySelector("[data-copy]");
      if (copyBtn) {
        copyBtn.onclick = async () => {
          await navigator.clipboard?.writeText(item.formattedReport || item.parentMessageFa || item.homeworkKids || "");
          showToast(t("copiedToast"));
        };
      }

      const baleBtn = card.querySelector("[data-balesend]");
      if (baleBtn) {
        baleBtn.onclick = async () => {
          const targetChat = plannerState.sendToBaleChatId || plannerState.baleChats[0]?.chat_id;
          if (!targetChat) return;
          try {
            const res = await fetch("./api/bale/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chatId: targetChat,
                text: item.formattedReport || item.parentMessageFa || item.homeworkKids || ""
              })
            });
            if (!res.ok) throw new Error("Send failed");
            showToast(t("baleSentToast"));
          } catch (err) {
            showToast(err.message);
          }
        };
      }

      listEl.appendChild(card);
    });
  }

  function renderLessonPlanner(root) {
    const saved = store.state.savedLessons;
    const { ageGroup, duration, esaType, topic, currentPlan, isLoading } = plannerState;
    const engageText = currentPlan?.engage || currentPlan?.warmup || "";
    const studyText = currentPlan?.study || [currentPlan?.vocab, currentPlan?.quiz].filter(Boolean).join("\n\n") || "";
    const activateText = currentPlan?.activate || currentPlan?.activity || "";

    root.innerHTML = `
      <div class="card no-print" style="margin-bottom:14px">
        <h3 style="margin-top:0">✨ ${t("plannerTitle")} (ESA)</h3>
        <div class="row-wrap" style="margin-bottom:10px">
          ${PRESET_TOPICS.map(
            (pt) => `<button class="chip-toggle" data-topic="${escapeHtml(pt.key)}">${pt.label}</button>`
          ).join("")}
        </div>
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("lessonTopic")}</label>
            <input class="input" id="planTopic" value="${escapeHtml(topic)}" />
          </div>
          <div class="field">
            <label>${t("esaPatternLabel")}</label>
            <select class="select" id="planEsaType">
              <option value="straight_arrow" ${esaType === "straight_arrow" ? "selected" : ""}>${t("esaStraightArrow")}</option>
              <option value="boomerang" ${esaType === "boomerang" ? "selected" : ""}>${t("esaBoomerang")}</option>
              <option value="patchwork" ${esaType === "patchwork" ? "selected" : ""}>${t("esaPatchwork")}</option>
            </select>
          </div>
          <div class="field">
            <label>${t("ageGroup")}</label>
            <select class="select" id="planAge">
              <option value="5-7" ${ageGroup === "5-7" ? "selected" : ""}>5–7 ${t("yearsOld")}</option>
              <option value="8-10" ${ageGroup === "8-10" ? "selected" : ""}>8–10 ${t("yearsOld")}</option>
              <option value="11-12" ${ageGroup === "11-12" ? "selected" : ""}>11–12 ${t("yearsOld")}</option>
            </select>
          </div>
          <div class="field">
            <label>${t("lessonDuration")}</label>
            <select class="select" id="planDur">
              <option value="30" ${duration === 30 ? "selected" : ""}>30 min</option>
              <option value="45" ${duration === 45 ? "selected" : ""}>45 min</option>
              <option value="60" ${duration === 60 ? "selected" : ""}>60 min</option>
            </select>
          </div>
        </div>
        <div class="row-wrap" style="margin-top:12px">
          <button class="btn btn-primary" id="btnGenOffline">⚡ ${t("generatePlan")}</button>
          <button class="btn btn-secondary" id="btnGenAI" ${isLoading ? "disabled" : ""}>
            🤖 ${isLoading ? t("generatingAI") : t("generateWithAI")}
          </button>
        </div>
      </div>

      ${
        currentPlan
          ? `
        <div class="card" style="margin-bottom:16px">
          <div class="row-between" style="margin-bottom:10px">
            <h3 style="margin:0;color:var(--primary-dark)" dir="ltr">📖 ${escapeHtml(currentPlan.title)}</h3>
            <div class="row-wrap no-print">
              <button class="btn btn-sm btn-primary" id="btnSaveLesson">💾 ${t("saveLesson")}</button>
              <button class="btn btn-sm btn-soft" id="btnCopyLesson">📋 ${t("copyLesson")}</button>
              <button class="btn btn-sm btn-soft" id="btnPrintLesson">🖨️ ${t("printLesson")}</button>
            </div>
          </div>
          <div class="stack">
            <div style="background:#fef3c7;border-inline-start:4px solid #f59e0b;padding:12px;border-radius:12px">
              <strong>🎭 ${t("esaEngage")}</strong>
              <div class="lesson-output" dir="ltr" style="text-align:left">${escapeHtml(engageText)}</div>
            </div>
            <div style="background:#e0e7ff;border-inline-start:4px solid #6366f1;padding:12px;border-radius:12px">
              <strong>📖 ${t("esaStudy")}</strong>
              <div class="lesson-output" dir="ltr" style="text-align:left">${escapeHtml(studyText)}</div>
            </div>
            <div style="background:#ccfbf1;border-inline-start:4px solid #0d9488;padding:12px;border-radius:12px">
              <strong>🚀 ${t("esaActivate")}</strong>
              <div class="lesson-output" dir="ltr" style="text-align:left">${escapeHtml(activateText)}</div>
            </div>
            <div style="background:var(--surface-alt);padding:12px;border-radius:12px">
              <strong>🏠 ${t("homeworkSection")}</strong>
              <div class="lesson-output" dir="ltr" style="text-align:left">${escapeHtml(currentPlan.homework)}</div>
            </div>
          </div>
        </div>
      `
          : ""
      }

      <div class="section-header no-print">
        <h3 class="section-title">📚 ${t("savedLessons")} (${saved.length})</h3>
      </div>
      <div class="stack no-print" id="savedLessonsList"></div>
    `;

    root.querySelectorAll("[data-topic]").forEach((chip) => {
      chip.onclick = () => {
        plannerState.topic = chip.dataset.topic;
        plannerState.currentPlan = buildOfflineLesson(plannerState);
        render();
      };
    });

    root.querySelector("#planTopic").oninput = (e) => {
      plannerState.topic = e.target.value;
    };
    root.querySelector("#planEsaType").onchange = (e) => {
      plannerState.esaType = e.target.value;
    };
    root.querySelector("#planAge").onchange = (e) => {
      plannerState.ageGroup = e.target.value;
    };
    root.querySelector("#planDur").onchange = (e) => {
      plannerState.duration = Number(e.target.value);
    };

    root.querySelector("#btnGenOffline").onclick = () => {
      plannerState.currentPlan = buildOfflineLesson(plannerState);
      render();
    };

    root.querySelector("#btnGenAI").onclick = async () => {
      plannerState.isLoading = true;
      render();
      try {
        const result = await generateWithAI(plannerState);
        plannerState.currentPlan = result.plan;
        if (result.fallback) showToast(t("aiNotConfigured"));
      } catch (err) {
        plannerState.currentPlan = buildOfflineLesson(plannerState);
        showToast(err.message || t("aiNotConfigured"));
      } finally {
        plannerState.isLoading = false;
        render();
      }
    };

    const saveBtn = root.querySelector("#btnSaveLesson");
    if (saveBtn) {
      saveBtn.onclick = () => {
        store.saveLesson(plannerState.currentPlan);
        showToast(t("lessonSavedToast"));
      };
    }

    const copyBtn = root.querySelector("#btnCopyLesson");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        await navigator.clipboard?.writeText(formatPlanAsText(plannerState.currentPlan));
        showToast(t("copiedToast"));
      };
    }

    const printBtn = root.querySelector("#btnPrintLesson");
    if (printBtn) {
      printBtn.onclick = () => window.print();
    }

    const savedList = root.querySelector("#savedLessonsList");
    saved.forEach((les) => {
      const card = document.createElement("div");
      card.className = "card row-between";
      card.innerHTML = `
        <div>
          <div style="font-weight:800" dir="ltr">${escapeHtml(les.title)}</div>
          <div style="font-size:0.8rem;color:var(--text-muted)" dir="ltr">${escapeHtml(les.homework || "")}</div>
        </div>
        <div class="row-wrap">
          <button class="btn btn-sm btn-soft" data-load="${les.id}">👁️</button>
          <button class="btn btn-sm btn-soft" style="color:var(--coral)" data-del="${les.id}">🗑️</button>
        </div>
      `;
      card.querySelector("[data-load]").onclick = () => {
        plannerState.currentPlan = les;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      card.querySelector("[data-del]").onclick = () => store.deleteLesson(les.id);
      savedList.appendChild(card);
    });
  }

  render();
  return container;
}
