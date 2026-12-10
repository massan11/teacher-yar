import { store } from "../store.js";
import {
  playStarSound,
  playFanfareSound,
  playTimerDoneSound,
  playTickSound,
  speakEnglish
} from "../audio.js";
import { escapeHtml } from "./dashboard.js";

const WHEEL_COLORS = [
  "#0d9488",
  "#f59e0b",
  "#6366f1",
  "#f43f5e",
  "#10b981",
  "#0ea5e9",
  "#ec4899",
  "#8b5cf6"
];

const uiState = {
  subTab: "stars",
  activeStudentId: "",
  roundStars: 0,
  rewardGoal: 5,
  timerTotal: 60,
  timerLeft: 60,
  timerRunning: false,
  timerHandle: null,
  activeDeckId: "",
  cardIndex: 0,
  isFlipped: false,
  wheelAngle: 0,
  isSpinning: false,
  wheelWinner: "",
  memoryTiles: [],
  flippedIndices: [],
  matchedPairs: 0,
  memoryLocked: false,
  esaStage: "engage"
};

export function renderToolkit({ t, params, showToast, openModal }) {
  if (params?.subTab) uiState.subTab = params.subTab;
  if (params?.studentId) {
    if (uiState.activeStudentId !== params.studentId) uiState.roundStars = 0;
    uiState.activeStudentId = params.studentId;
  }
  if (!uiState.activeStudentId) {
    uiState.activeStudentId = store.state.students[0]?.id || "";
  }
  if (!uiState.activeDeckId) {
    uiState.activeDeckId = store.state.flashcardDecks[0]?.id || "deck-animals";
  }

  const container = document.createElement("div");

  function stopTimerInterval() {
    if (uiState.timerHandle) {
      clearInterval(uiState.timerHandle);
      uiState.timerHandle = null;
    }
    uiState.timerRunning = false;
  }

  function render() {
    const soundOn = store.state.settings.soundEnabled;
    const subTab = uiState.subTab;
    const esa = uiState.esaStage;
    const esaHint =
      esa === "engage"
        ? t("esaEngageHint")
        : esa === "study"
        ? t("esaStudyHint")
        : t("esaActivateHint");

    container.innerHTML = `
      <div class="card" style="padding:10px 12px;margin-bottom:10px">
        <div class="row-between" style="margin-bottom:6px">
          <strong style="font-size:0.84rem">🧭 ${t("esaStageLabel")}</strong>
          <div class="row-wrap">
            <button class="chip-toggle ${esa === "engage" ? "selected" : ""}" data-esa="engage">🎭 ${t("esaEngage")}</button>
            <button class="chip-toggle ${esa === "study" ? "selected" : ""}" data-esa="study">📖 ${t("esaStudy")}</button>
            <button class="chip-toggle ${esa === "activate" ? "selected" : ""}" data-esa="activate">🚀 ${t("esaActivate")}</button>
          </div>
        </div>
        <div style="font-size:0.78rem;color:var(--text-muted)">${esaHint}</div>
      </div>

      <div class="row-between" style="margin-bottom:10px">
        <div class="seg-tabs" style="margin-bottom:0;flex:1">
          <button class="seg-tab ${subTab === "stars" ? "active" : ""}" data-sub="stars">⭐ ${t("toolkitStars")}</button>
          <button class="seg-tab ${subTab === "timer" ? "active" : ""}" data-sub="timer">⏱️ ${t("toolkitTimer")}</button>
          <button class="seg-tab ${subTab === "cards" ? "active" : ""}" data-sub="cards">🃏 ${t("toolkitFlashcards")}</button>
          <button class="seg-tab ${subTab === "wheel" ? "active" : ""}" data-sub="wheel">🎡 ${t("toolkitWheel")}</button>
          <button class="seg-tab ${subTab === "memory" ? "active" : ""}" data-sub="memory">🧩 ${t("toolkitGame")}</button>
        </div>
        <button class="icon-btn" id="btnToggleSound" title="${soundOn ? t("soundOn") : t("soundOff")}">
          ${soundOn ? "🔊" : "🔇"}
        </button>
      </div>
      <div id="toolkitBody"></div>
    `;

    container.querySelectorAll("[data-esa]").forEach((b) => {
      b.onclick = () => {
        uiState.esaStage = b.dataset.esa;
        if (uiState.esaStage === "engage") uiState.subTab = "wheel";
        else if (uiState.esaStage === "study") uiState.subTab = "cards";
        else uiState.subTab = "stars";
        render();
      };
    });

    container.querySelectorAll("[data-sub]").forEach((b) => {
      b.onclick = () => {
        if (uiState.subTab === "timer" && b.dataset.sub !== "timer") {
          stopTimerInterval();
        }
        uiState.subTab = b.dataset.sub;
        render();
      };
    });

    container.querySelector("#btnToggleSound").onclick = () => {
      store.updateSettings({ soundEnabled: !store.state.settings.soundEnabled });
    };

    const body = container.querySelector("#toolkitBody");
    if (uiState.subTab === "stars") renderStarJar(body);
    else if (uiState.subTab === "timer") renderTimer(body);
    else if (uiState.subTab === "cards") renderFlashcards(body);
    else if (uiState.subTab === "wheel") renderWheel(body);
    else renderMemory(body);
  }

  // 1. Star & Reward Jar
  function renderStarJar(root) {
    const students = store.state.students;
    if (!students.some((s) => s.id === uiState.activeStudentId) && students[0]) {
      uiState.activeStudentId = students[0].id;
    }
    const activeStu = students.find((s) => s.id === uiState.activeStudentId);
    const goalReached = uiState.roundStars >= uiState.rewardGoal;

    root.innerHTML = `
      <div class="card" style="margin-bottom:12px">
        <div class="form-grid form-grid-2">
          <div class="field">
            <label>${t("selectActiveKid")}</label>
            <select class="select" id="starStudentSelect">
              ${
                students.length
                  ? students
                      .map(
                        (s) =>
                          `<option value="${s.id}" ${s.id === uiState.activeStudentId ? "selected" : ""}>${s.avatarEmoji || "🌟"} ${escapeHtml(s.name)} (⭐ ${s.stars || 0})</option>`
                      )
                      .join("")
                  : `<option value="">-</option>`
              }
            </select>
          </div>
          <div class="field">
            <label>${t("rewardGoal")}</label>
            <select class="select" id="starGoalSelect">
              ${[5, 8, 10, 15]
                .map((g) => `<option value="${g}" ${g === uiState.rewardGoal ? "selected" : ""}>${g} ⭐</option>`)
                .join("")}
            </select>
          </div>
        </div>
      </div>

      <div class="star-stage">
        <div style="font-size:1.25rem;font-weight:800">
          ${activeStu ? `${activeStu.avatarEmoji || "🌟"} ${escapeHtml(activeStu.name)}` : "🌟"}
        </div>
        <div style="color:var(--text-muted);font-size:0.9rem;margin-top:4px">
          <span dir="ltr">${uiState.roundStars} / ${uiState.rewardGoal}</span> ⭐ ${activeStu ? `• <span dir="ltr">Total: ${activeStu.stars || 0} ⭐</span>` : ""}
        </div>

        <div class="star-jar" id="starJarBox">
          ${
            uiState.roundStars === 0
              ? `<span style="color:var(--text-muted);align-self:center">✨ ⭐ ✨</span>`
              : Array.from({ length: uiState.roundStars })
                  .map((_, i) => `<span class="star-token">${(i + 1) % 5 === 0 ? "🌟" : "⭐"}</span>`)
                  .join("")
          }
        </div>

        ${
          goalReached
            ? `<div class="badge badge-green" style="font-size:1rem;padding:8px 16px;margin-bottom:12px">${t("rewardGoalReached")}</div>`
            : ""
        }

        <div class="row-wrap" style="justify-content:center">
          <button class="btn btn-accent" style="font-size:1.05rem;padding:12px 22px" id="btnAdd1Star">
            ⭐ ${t("giveStar")}
          </button>
          <button class="btn btn-primary" id="btnAdd3Stars">
            🌟 ${t("giveBonusStars")}
          </button>
          <button class="btn btn-soft" id="btnResetStars">
            🔄 ${t("resetRound")}
          </button>
        </div>
      </div>
    `;

    root.querySelector("#starStudentSelect").onchange = (e) => {
      uiState.activeStudentId = e.target.value;
      uiState.roundStars = 0;
      renderStarJar(root);
    };
    root.querySelector("#starGoalSelect").onchange = (e) => {
      uiState.rewardGoal = Number(e.target.value);
      renderStarJar(root);
    };
    root.querySelector("#btnAdd1Star").onclick = () => awardStars(1);
    root.querySelector("#btnAdd3Stars").onclick = () => awardStars(3);
    root.querySelector("#btnResetStars").onclick = () => {
      uiState.roundStars = 0;
      renderStarJar(root);
    };
  }

  function awardStars(count) {
    const prev = uiState.roundStars;
    uiState.roundStars += count;
    if (prev < uiState.rewardGoal && uiState.roundStars >= uiState.rewardGoal) {
      playFanfareSound();
    } else {
      playStarSound();
    }
    if (uiState.activeStudentId) {
      store.addStars(uiState.activeStudentId, count);
    } else {
      render();
    }
  }

  // 2. Visual Kids Timer
  function renderTimer(root) {
    const deg = uiState.timerTotal > 0 ? Math.round((uiState.timerLeft / uiState.timerTotal) * 360) : 0;
    const mins = String(Math.floor(uiState.timerLeft / 60)).padStart(2, "0");
    const secs = String(uiState.timerLeft % 60).padStart(2, "0");

    root.innerHTML = `
      <div class="card" style="text-align:center">
        <div class="row-wrap" style="justify-content:center;margin-bottom:10px">
          ${[
            { sec: 30, label: "30s" },
            { sec: 60, label: "1m" },
            { sec: 120, label: "2m" },
            { sec: 180, label: "3m" },
            { sec: 300, label: "5m" }
          ]
            .map(
              (p) =>
                `<button class="chip-toggle ${uiState.timerTotal === p.sec ? "selected" : ""}" data-preset="${p.sec}">${p.label}</button>`
            )
            .join("")}
        </div>

        <div class="timer-ring" style="--deg:${deg}deg">
          <div class="timer-inner">
            <div class="timer-digits" dir="ltr">${mins}:${secs}</div>
            <div style="font-size:0.8rem;color:var(--text-muted)">${uiState.timerLeft === 0 ? t("timesUp") : "⏱️"}</div>
          </div>
        </div>

        <div class="row-wrap" style="justify-content:center">
          <button class="btn ${uiState.timerRunning ? "btn-accent" : "btn-primary"}" id="btnTimerToggle">
            ${uiState.timerRunning ? `⏸ ${t("timerPause")}` : `▶ ${t("timerStart")}`}
          </button>
          <button class="btn btn-soft" id="btnTimerReset">🔄 ${t("timerReset")}</button>
        </div>
      </div>
    `;

    root.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.onclick = () => {
        stopTimerInterval();
        uiState.timerTotal = Number(btn.dataset.preset);
        uiState.timerLeft = uiState.timerTotal;
        renderTimer(root);
      };
    });

    root.querySelector("#btnTimerToggle").onclick = () => {
      if (uiState.timerRunning) {
        stopTimerInterval();
        renderTimer(root);
      } else {
        if (uiState.timerLeft <= 0) uiState.timerLeft = uiState.timerTotal;
        uiState.timerRunning = true;
        uiState.timerHandle = setInterval(() => {
          uiState.timerLeft = Math.max(0, uiState.timerLeft - 1);
          if (uiState.timerLeft === 0) {
            stopTimerInterval();
            playTimerDoneSound();
            showToast(`⏰ ${t("timesUp")}`);
          }
          const bodyEl = container.querySelector("#toolkitBody");
          if (uiState.subTab === "timer" && bodyEl) renderTimer(bodyEl);
        }, 1000);
        renderTimer(root);
      }
    };

    root.querySelector("#btnTimerReset").onclick = () => {
      stopTimerInterval();
      uiState.timerLeft = uiState.timerTotal;
      renderTimer(root);
    };
  }

  // 3. Interactive 3D Flashcards
  function renderFlashcards(root) {
    const decks = store.state.flashcardDecks;
    const deck = decks.find((d) => d.id === uiState.activeDeckId) || decks[0];
    const cards = deck?.cards || [];
    if (uiState.cardIndex >= cards.length) uiState.cardIndex = 0;
    const card = cards[uiState.cardIndex];
    const lang = store.state.settings.lang;

    root.innerHTML = `
      <div class="card" style="margin-bottom:12px">
        <div class="row-between">
          <div class="field" style="flex:1;min-width:190px">
            <label>${t("selectDeck")}</label>
            <select class="select" id="deckSelect">
              ${decks
                .map(
                  (d) =>
                    `<option value="${d.id}" ${d.id === deck.id ? "selected" : ""}>${d.emoji} ${escapeHtml(lang === "fa" ? d.titleFa : d.titleEn)} (${d.cards.length})</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="row-wrap" style="align-self:flex-end">
            <button class="btn btn-sm btn-secondary" id="btnAiDeck">🤖 ${t("aiDeckBtn")}</button>
            <button class="btn btn-sm btn-primary" id="btnNewCard">+ ${t("addCustomCard")}</button>
          </div>
        </div>
      </div>

      ${
        card
          ? `
        <div class="flashcard-scene" id="flashScene">
          <div class="flashcard-card ${uiState.isFlipped ? "flipped" : ""}">
            <div class="flashcard-face">
              <div class="flashcard-emoji">${escapeHtml(card.emoji || "📘")}</div>
              <div class="flashcard-word">${escapeHtml(card.word)}</div>
              ${card.phonetic ? `<div style="color:var(--text-muted);font-size:0.9rem;direction:ltr">${escapeHtml(card.phonetic)}</div>` : ""}
              <div style="margin-top:10px;font-size:0.78rem;color:var(--text-muted)">${t("tapToFlip")}</div>
            </div>
            <div class="flashcard-face flashcard-back">
              <div class="flashcard-emoji">${escapeHtml(card.emoji || "📘")}</div>
              <div style="font-size:1.75rem;font-weight:800;color:var(--primary-dark)">${escapeHtml(card.meaning)}</div>
              <div style="font-size:1rem;color:var(--text-muted);margin-top:6px;direction:ltr">${escapeHtml(card.word)}</div>
            </div>
          </div>
        </div>

        <div class="row-wrap" style="justify-content:center;margin-top:10px">
          <button class="btn btn-soft" id="btnPrevCard">◀ ${t("prevCard")}</button>
          <button class="btn btn-secondary" id="btnSpeakCard">🔊 ${t("pronounce")}</button>
          <button class="btn btn-soft" id="btnShuffleCard">🔀 ${t("shuffle")}</button>
          <button class="btn btn-soft" id="btnNextCard">${t("nextCard")} ▶</button>
        </div>
        <div dir="ltr" style="text-align:center;color:var(--text-muted);font-size:0.84rem;margin-top:6px">
          ${uiState.cardIndex + 1} / ${cards.length}
        </div>
      `
          : ""
      }
    `;

    root.querySelector("#deckSelect").onchange = (e) => {
      uiState.activeDeckId = e.target.value;
      uiState.cardIndex = 0;
      uiState.isFlipped = false;
      renderFlashcards(root);
    };

    root.querySelector("#btnNewCard").onclick = () => openAddCardModal(deck.id, root);
    root.querySelector("#btnAiDeck").onclick = () => openAiDeckModal(root);

    const scene = root.querySelector("#flashScene");
    if (scene) {
      scene.onclick = () => {
        uiState.isFlipped = !uiState.isFlipped;
        scene.querySelector(".flashcard-card").classList.toggle("flipped", uiState.isFlipped);
      };
    }

    const speakBtn = root.querySelector("#btnSpeakCard");
    if (speakBtn && card) {
      speakBtn.onclick = () => speakEnglish(card.word);
    }

    const prevBtn = root.querySelector("#btnPrevCard");
    if (prevBtn) {
      prevBtn.onclick = () => {
        uiState.cardIndex = (uiState.cardIndex - 1 + cards.length) % cards.length;
        uiState.isFlipped = false;
        renderFlashcards(root);
      };
    }

    const nextBtn = root.querySelector("#btnNextCard");
    if (nextBtn) {
      nextBtn.onclick = () => {
        uiState.cardIndex = (uiState.cardIndex + 1) % cards.length;
        uiState.isFlipped = false;
        renderFlashcards(root);
      };
    }

    const shufBtn = root.querySelector("#btnShuffleCard");
    if (shufBtn) {
      shufBtn.onclick = () => {
        uiState.cardIndex = Math.floor(Math.random() * cards.length);
        uiState.isFlipped = false;
        renderFlashcards(root);
      };
    }
  }

  function openAddCardModal(deckId, root) {
    const form = document.createElement("div");
    form.innerHTML = `
      <h3 style="margin-top:0">🃏 ${t("addCustomCard")}</h3>
      <div class="form-grid">
        <div class="field">
          <label>${t("wordEnglish")}</label>
          <input class="input" id="newWord" placeholder="e.g., Tiger" />
        </div>
        <div class="field">
          <label>${t("meaningPersian")}</label>
          <input class="input" id="newMeaning" placeholder="مثلاً: ببر" />
        </div>
        <div class="field">
          <label>${t("emojiIcon")}</label>
          <input class="input" id="newEmoji" value="🐯" />
        </div>
      </div>
      <div class="row-wrap" style="justify-content:flex-end;margin-top:14px">
        <button class="btn btn-soft" id="cardCancel">${t("cancel")}</button>
        <button class="btn btn-primary" id="cardSave">${t("save")}</button>
      </div>
    `;
    const close = openModal(form);
    form.querySelector("#cardCancel").onclick = close;
    form.querySelector("#cardSave").onclick = () => {
      const word = form.querySelector("#newWord").value.trim();
      const meaning = form.querySelector("#newMeaning").value.trim();
      const emoji = form.querySelector("#newEmoji").value.trim() || "📘";
      if (!word || !meaning) return;
      store.addCardToDeck(deckId, { word, meaning, emoji, phonetic: "" });
      close();
    };
  }

  function openAiDeckModal(root) {
    const form = document.createElement("div");
    form.innerHTML = `
      <h3 style="margin-top:0">🤖 ${t("aiDeckBtn")}</h3>
      <div class="field">
        <label>${t("aiDeckTopicPrompt")}</label>
        <input class="input" id="aiDeckTopic" placeholder="e.g., Space & Planets" />
      </div>
      <div class="row-wrap" style="justify-content:flex-end;margin-top:14px">
        <button class="btn btn-soft" id="aiDeckCancel">${t("cancel")}</button>
        <button class="btn btn-secondary" id="aiDeckGenerate">✨ ${t("generateWithAI")}</button>
      </div>
    `;
    const close = openModal(form);
    form.querySelector("#aiDeckCancel").onclick = close;
    const genBtn = form.querySelector("#aiDeckGenerate");
    genBtn.onclick = async () => {
      const topic = form.querySelector("#aiDeckTopic").value.trim();
      if (!topic) return;
      genBtn.disabled = true;
      genBtn.textContent = "⏳ ...";
      try {
        let deck = null;
        try {
          const res = await fetch("./api/ai/flashcards", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic, count: 8 })
          });
          const data = await res.json();
          if (res.ok && data?.deck) deck = data.deck;
        } catch {
          // Server unreachable; try direct Gemini API below
        }
        if (!deck) {
          const apiKey = (store.state.settings.aiApiKey || "").trim();
          if (!apiKey) throw new Error(t("aiNotConfigured"));
          const gRes = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
              body: JSON.stringify({
                contents: [{ parts: [{ text: `Create 8 kid-friendly English flashcards for topic: "${topic}". Return strictly valid JSON: {"titleFa":"عنوان فارسی","titleEn":"${topic}","emoji":"📘","cards":[{"word":"Apple","meaning":"سیب","emoji":"🍎","phonetic":"/ˈæp.əl/"}]}` }] }],
                generationConfig: { responseMimeType: "application/json" }
              })
            }
          );
          if (!gRes.ok) throw new Error(`Gemini error ${gRes.status}`);
          const gData = await gRes.json();
          deck = JSON.parse(gData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
        }
        const created = store.addDeck(deck);
        uiState.activeDeckId = created.id;
        uiState.cardIndex = 0;
        uiState.isFlipped = false;
        close();
        renderFlashcards(root);
      } catch (err) {
        genBtn.disabled = false;
        genBtn.textContent = `✨ ${t("generateWithAI")}`;
        showToast(err.message);
      }
    };
  }

  // 4. Spin the Wheel
  function renderWheel(root) {
    const items = store.state.wheelItems;
    root.innerHTML = `
      <div class="card" style="text-align:center;margin-bottom:12px">
        <div class="wheel-wrap">
          <div class="wheel-pointer">🔻</div>
          <canvas id="wheelCanvas" width="320" height="320"></canvas>
        </div>

        ${
          uiState.wheelWinner
            ? `<div class="badge badge-amber" style="font-size:1rem;padding:8px 16px;margin-bottom:12px">${t("wheelResult")} <span dir="auto">${escapeHtml(uiState.wheelWinner)}</span></div>`
            : ""
        }

        <div>
          <button class="btn btn-coral" style="font-size:1.1rem;padding:12px 28px" id="btnSpin" ${uiState.isSpinning ? "disabled" : ""}>
            🎡 ${t("spinNow")}
          </button>
        </div>
      </div>

      <div class="card">
        <div class="field">
          <label>${t("wheelItemsHint")}</label>
          <textarea class="textarea" id="wheelInput" dir="ltr">${escapeHtml(items.join("\n"))}</textarea>
        </div>
        <div style="margin-top:10px">
          <button class="btn btn-sm btn-primary" id="btnSaveWheel">${t("wheelUpdate")}</button>
        </div>
      </div>
    `;

    const canvas = root.querySelector("#wheelCanvas");
    drawWheel(canvas, items, uiState.wheelAngle);

    root.querySelector("#btnSpin").onclick = () => {
      if (uiState.isSpinning || items.length < 2) return;
      uiState.isSpinning = true;
      uiState.wheelWinner = "";
      const startAngle = uiState.wheelAngle;
      const extraSpin = Math.PI * 2 * (5 + Math.random() * 4);
      const duration = 3400;
      const startTime = performance.now();
      let lastSlice = -1;

      function frame(now) {
        const elapsed = now - startTime;
        const p = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        uiState.wheelAngle = startAngle + extraSpin * eased;
        drawWheel(canvas, items, uiState.wheelAngle);

        const sliceArc = (Math.PI * 2) / items.length;
        const pointerNorm = ((Math.PI * 1.5 - uiState.wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        const currentSlice = Math.floor(pointerNorm / sliceArc) % items.length;
        if (currentSlice !== lastSlice) {
          lastSlice = currentSlice;
          playTickSound();
        }

        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          uiState.isSpinning = false;
          uiState.wheelWinner = items[currentSlice];
          playFanfareSound();
          renderWheel(root);
        }
      }
      requestAnimationFrame(frame);
    };

    root.querySelector("#btnSaveWheel").onclick = () => {
      const lines = root.querySelector("#wheelInput").value.split("\n");
      uiState.wheelWinner = "";
      store.setWheelItems(lines);
    };
  }

  function drawWheel(canvas, items, angle) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 6;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!items.length) return;
    const arc = (Math.PI * 2) / items.length;
    items.forEach((label, i) => {
      const start = angle + i * arc;
      const end = start + arc;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + arc / 2);
      ctx.direction = "ltr";
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px sans-serif";
      const short = label.length > 18 ? label.slice(0, 17) + "…" : label;
      ctx.fillText(short, r - 14, 5);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  // 5. Memory Match Game (Emoji <-> English Word)
  function initMemoryGame() {
    const decks = store.state.flashcardDecks;
    const deck = decks.find((d) => d.id === uiState.activeDeckId) || decks[0];
    const pool = (deck?.cards || []).slice().sort(() => Math.random() - 0.5).slice(0, 6);
    const tiles = [];
    pool.forEach((c, idx) => {
      tiles.push({ pairId: idx, type: "emoji", label: c.emoji, word: c.word, matched: false });
      tiles.push({ pairId: idx, type: "word", label: c.word, word: c.word, matched: false });
    });
    uiState.memoryTiles = tiles.sort(() => Math.random() - 0.5);
    uiState.flippedIndices = [];
    uiState.matchedPairs = 0;
    uiState.memoryLocked = false;
  }

  function renderMemory(root) {
    if (uiState.memoryTiles.length === 0) initMemoryGame();
    const totalPairs = uiState.memoryTiles.length / 2;

    root.innerHTML = `
      <div class="card">
        <div class="row-between" style="margin-bottom:10px">
          <span class="badge badge-indigo">${t("memoryPairsFound")} <span dir="ltr">${uiState.matchedPairs} / ${totalPairs}</span></span>
          <button class="btn btn-sm btn-primary" id="btnNewMemory">🔄 ${t("newGame")}</button>
        </div>
        ${
          uiState.matchedPairs === totalPairs && totalPairs > 0
            ? `<div class="badge badge-green" style="width:100%;justify-content:center;padding:10px;font-size:0.95rem;margin-bottom:8px">${t("memoryWin")}</div>`
            : ""
        }
        <div class="memory-grid" id="memoryGrid"></div>
      </div>
    `;

    root.querySelector("#btnNewMemory").onclick = () => {
      initMemoryGame();
      renderMemory(root);
    };

    const grid = root.querySelector("#memoryGrid");
    uiState.memoryTiles.forEach((tile, idx) => {
      const isOpen = uiState.flippedIndices.includes(idx) || tile.matched;
      const btn = document.createElement("button");
      btn.className = `memory-tile ${isOpen ? "open" : ""} ${tile.matched ? "matched" : ""}`;
      btn.innerHTML = isOpen
        ? tile.type === "emoji"
          ? `<span style="font-size:2rem">${escapeHtml(tile.label)}</span>`
          : `<span style="direction:ltr">${escapeHtml(tile.label)}</span>`
        : "❓";

      btn.onclick = () => {
        if (uiState.memoryLocked || isOpen) return;
        uiState.flippedIndices.push(idx);
        if (tile.type === "word") speakEnglish(tile.word);
        renderMemory(root);

        if (uiState.flippedIndices.length === 2) {
          const [i1, i2] = uiState.flippedIndices;
          const t1 = uiState.memoryTiles[i1];
          const t2 = uiState.memoryTiles[i2];
          if (t1.pairId === t2.pairId) {
            t1.matched = true;
            t2.matched = true;
            uiState.matchedPairs += 1;
            uiState.flippedIndices = [];
            if (uiState.matchedPairs === totalPairs) playFanfareSound();
            else playStarSound();
            renderMemory(root);
          } else {
            uiState.memoryLocked = true;
            setTimeout(() => {
              uiState.flippedIndices = [];
              uiState.memoryLocked = false;
              const bodyEl = container.querySelector("#toolkitBody");
              if (uiState.subTab === "memory" && bodyEl) renderMemory(bodyEl);
            }, 750);
          }
        }
      };

      grid.appendChild(btn);
    });
  }

  render();
  return container;
}
