// LocalStorage state manager, default kids decks, and sample data for TeacherYar

const STORAGE_KEY = "teacheryar_v1_data";

export const DEFAULT_FLASHCARD_DECKS = [
  {
    id: "deck-animals",
    titleFa: "حیوانات (Animals)",
    titleEn: "Animals",
    emoji: "🦁",
    cards: [
      { word: "Lion", meaning: "شیر", emoji: "🦁", phonetic: "/ˈlaɪ.ən/" },
      { word: "Elephant", meaning: "فیل", emoji: "🐘", phonetic: "/ˈel.ɪ.fənt/" },
      { word: "Rabbit", meaning: "خرگوش", emoji: "🐰", phonetic: "/ˈræb.ɪt/" },
      { word: "Monkey", meaning: "میمون", emoji: "🐵", phonetic: "/ˈmʌŋ.ki/" },
      { word: "Giraffe", meaning: "زرافه", emoji: "🦒", phonetic: "/dʒɪˈrɑːf/" },
      { word: "Penguin", meaning: "پنگوئن", emoji: "🐧", phonetic: "/ˈpeŋ.ɡwɪn/" },
      { word: "Butterfly", meaning: "پروانه", emoji: "🦋", phonetic: "/ˈbʌt.ə.flaɪ/" },
      { word: "Dolphin", meaning: "دلفین", emoji: "🐬", phonetic: "/ˈdɒl.fɪn/" }
    ]
  },
  {
    id: "deck-food",
    titleFa: "خوراکی‌ها (Food)",
    titleEn: "Food & Drinks",
    emoji: "🍓",
    cards: [
      { word: "Apple", meaning: "سیب", emoji: "🍎", phonetic: "/ˈæp.əl/" },
      { word: "Banana", meaning: "موز", emoji: "🍌", phonetic: "/bəˈnɑː.nə/" },
      { word: "Strawberry", meaning: "توت‌فرنگی", emoji: "🍓", phonetic: "/ˈstrɔː.bər.i/" },
      { word: "Pizza", meaning: "پیتزا", emoji: "🍕", phonetic: "/ˈpiːt.sə/" },
      { word: "Ice Cream", meaning: "بستنی", emoji: "🍦", phonetic: "/ˈaɪs ˌkriːm/" },
      { word: "Milk", meaning: "شیر", emoji: "🥛", phonetic: "/mɪlk/" },
      { word: "Bread", meaning: "نان", emoji: "🍞", phonetic: "/bred/" },
      { word: "Watermelon", meaning: "هندوانه", emoji: "🍉", phonetic: "/ˈwɔː.tə.mel.ən/" }
    ]
  },
  {
    id: "deck-colors",
    titleFa: "رنگ‌ها و شکل‌ها",
    titleEn: "Colors & Shapes",
    emoji: "🎨",
    cards: [
      { word: "Red", meaning: "قرمز", emoji: "🔴", phonetic: "/red/" },
      { word: "Blue", meaning: "آبی", emoji: "🔵", phonetic: "/bluː/" },
      { word: "Yellow", meaning: "زرد", emoji: "🟡", phonetic: "/ˈjel.əʊ/" },
      { word: "Green", meaning: "سبز", emoji: "🟢", phonetic: "/ɡriːn/" },
      { word: "Purple", meaning: "بنفش", emoji: "🟣", phonetic: "/ˈpɜː.pəl/" },
      { word: "Star", meaning: "ستاره", emoji: "⭐", phonetic: "/stɑːr/" },
      { word: "Heart", meaning: "قلب", emoji: "❤️", phonetic: "/hɑːt/" },
      { word: "Circle", meaning: "دایره", emoji: "⭕", phonetic: "/ˈsɜː.kəl/" }
    ]
  },
  {
    id: "deck-feelings",
    titleFa: "احساسات (Feelings)",
    titleEn: "Feelings",
    emoji: "😊",
    cards: [
      { word: "Happy", meaning: "خوشحال", emoji: "😊", phonetic: "/ˈhæp.i/" },
      { word: "Sad", meaning: "ناراحت", emoji: "😢", phonetic: "/sæd/" },
      { word: "Excited", meaning: "هیجان‌زده", emoji: "🤩", phonetic: "/ɪkˈsaɪ.tɪd/" },
      { word: "Sleepy", meaning: "خواب‌آلود", emoji: "😴", phonetic: "/ˈsliː.pi/" },
      { word: "Hungry", meaning: "گرسنه", emoji: "😋", phonetic: "/ˈhʌŋ.ɡri/" },
      { word: "Surprised", meaning: "متعجب", emoji: "😲", phonetic: "/səˈpraɪzd/" }
    ]
  },
  {
    id: "deck-actions",
    titleFa: "افعال حرکتی (Actions)",
    titleEn: "Action Verbs",
    emoji: "🏃",
    cards: [
      { word: "Jump", meaning: "پریدن", emoji: "🦘", phonetic: "/dʒʌmp/" },
      { word: "Run", meaning: "دویدن", emoji: "🏃", phonetic: "/rʌn/" },
      { word: "Swim", meaning: "شنا کردن", emoji: "🏊", phonetic: "/swɪm/" },
      { word: "Clap", meaning: "دست زدن", emoji: "👏", phonetic: "/klæp/" },
      { word: "Dance", meaning: "رقصیدن", emoji: "💃", phonetic: "/dɑːns/" },
      { word: "Sing", meaning: "آواز خواندن", emoji: "🎤", phonetic: "/sɪŋ/" }
    ]
  }
];

function getTodayWeekdayKey() {
  const map = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return map[new Date().getDay()];
}

export function getDefaultState() {
  const todayDay = getTodayWeekdayKey();
  return {
    version: 1,
    updatedAt: "",
    settings: {
      lang: "fa",
      teacherName: "",
      currency: "تومان",
      aiProvider: "gemini",
      aiApiKey: "",
      baleToken: "",
      syncUrl: "",
      syncId: "",
      syncPin: "",
      soundEnabled: true
    },
    students: [
      {
        id: "stu-1",
        name: "سارا محمدی (Sara)",
        age: 7,
        level: "Pre-A1 Starters",
        parentName: "خانم محمدی",
        parentPhone: "09120000001",
        avatarEmoji: "🦄",
        packageSessions: 10,
        usedSessions: 8,
        tuitionAmount: "2,500,000",
        stars: 24,
        notes: "عاشق حیوانات و بازی با فلش‌کارت است."
      },
      {
        id: "stu-2",
        name: "آرتین کریمی (Artin)",
        age: 9,
        level: "A1 Movers",
        parentName: "آقای کریمی",
        parentPhone: "09120000002",
        avatarEmoji: "🦖",
        packageSessions: 8,
        usedSessions: 3,
        tuitionAmount: "2,000,000",
        stars: 18,
        notes: "تلفظ خوبی دارد؛ روی جمله‌سازی کار شود."
      },
      {
        id: "stu-3",
        name: "باران رضایی (Baran)",
        age: 6,
        level: "Phonics & Starter",
        parentName: "خانم رضایی",
        parentPhone: "09120000003",
        avatarEmoji: "🦋",
        packageSessions: 12,
        usedSessions: 11,
        tuitionAmount: "3,000,000",
        stars: 31,
        notes: "با آهنگ و نقاشی خیلی سریع یاد می‌گیرد."
      }
    ],
    classes: [
      {
        id: "cls-1",
        studentId: "stu-1",
        day: todayDay,
        time: "16:30",
        duration: 45,
        topic: "Animals & Can/Can't",
        homework: "Draw your favorite animal and say 3 sentences",
        status: "scheduled"
      },
      {
        id: "cls-2",
        studentId: "stu-2",
        day: todayDay,
        time: "18:00",
        duration: 60,
        topic: "Food & Like / Don't Like",
        homework: "Record a 30s voice about your breakfast",
        status: "scheduled"
      },
      {
        id: "cls-3",
        studentId: "stu-3",
        day: "wed",
        time: "17:00",
        duration: 45,
        topic: "Colors & Shapes",
        homework: "Find 3 red things in your room",
        status: "done"
      }
    ],
    flashcardDecks: JSON.parse(JSON.stringify(DEFAULT_FLASHCARD_DECKS)),
    savedLessons: [],
    localVoiceHistory: [],
    wheelItems: [
      "🦁 Name 3 Animals",
      "⭐ +2 Bonus Stars!",
      "🎤 Sing ABC Song",
      "🤸 Jump 5 Times",
      "🍎 Name 2 Fruits",
      "🎨 What color is it?"
    ]
  };
}

class Store {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
  }

  _sanitizeState(stateObj) {
    const seenStu = new Set();
    if (Array.isArray(stateObj.students)) {
      stateObj.students = stateObj.students.map((s) => {
        let id = s && typeof s.id === "string" && s.id.trim() ? s.id : "";
        if (!id || seenStu.has(id)) {
          id = this.uid("stu");
        }
        seenStu.add(id);
        return { ...s, id };
      });
    }
    const seenCls = new Set();
    if (Array.isArray(stateObj.classes)) {
      stateObj.classes = stateObj.classes.map((c) => {
        let id = c && typeof c.id === "string" && c.id.trim() ? c.id : "";
        if (!id || seenCls.has(id)) {
          id = this.uid("cls");
        }
        seenCls.add(id);
        return { ...c, id };
      });
    }
    return stateObj;
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      const defaults = getDefaultState();
      return this._sanitizeState({
        ...defaults,
        ...parsed,
        settings: { ...defaults.settings, ...(parsed.settings || {}) },
        flashcardDecks:
          Array.isArray(parsed.flashcardDecks) && parsed.flashcardDecks.length > 0
            ? parsed.flashcardDecks
            : defaults.flashcardDecks,
        wheelItems:
          Array.isArray(parsed.wheelItems) && parsed.wheelItems.length > 0
            ? parsed.wheelItems
            : defaults.wheelItems
      });
    } catch {
      return getDefaultState();
    }
  }

  save(skipSync = false) {
    if (!skipSync) {
      this.state.updatedAt = new Date().toISOString();
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    this.notify();
    if (!skipSync) {
      this.schedulePushSync();
    }
  }

  _getSyncBase() {
    const u = (this.state.settings.syncUrl || "").trim().replace(/\/+$/, "");
    return u ? `${u}/api/sync` : "./api/sync";
  }

  _buildSafeSyncData() {
    const { aiApiKey, baleToken, syncPin, ...publicSettings } = this.state.settings || {};
    return {
      version: this.state.version,
      settings: publicSettings,
      students: this.state.students,
      classes: this.state.classes,
      flashcardDecks: this.state.flashcardDecks,
      savedLessons: this.state.savedLessons,
      localVoiceHistory: this.state.localVoiceHistory || [],
      wheelItems: this.state.wheelItems
    };
  }

  schedulePushSync() {
    const { syncId, syncPin } = this.state.settings || {};
    if (!syncId?.trim() || !syncPin?.trim()) return;
    clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => {
      this.pushSync().catch(() => {});
    }, 800);
  }

  async pushSync() {
    const { syncId, syncPin } = this.state.settings || {};
    if (!syncId?.trim() || !syncPin?.trim()) return false;
    const res = await fetch(this._getSyncBase(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: syncId.trim(),
        pin: syncPin.trim(),
        updatedAt: this.state.updatedAt || new Date().toISOString(),
        data: this._buildSafeSyncData()
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Sync error ${res.status}`);
    }
    return true;
  }

  async pullSync(force = false) {
    const { syncId, syncPin } = this.state.settings || {};
    if (!syncId?.trim() || !syncPin?.trim()) return false;
    const url = `${this._getSyncBase()}?workspaceId=${encodeURIComponent(syncId.trim())}`;
    const res = await fetch(url, {
      headers: { "X-Sync-Pin": syncPin.trim() }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Sync error ${res.status}`);
    }
    const body = await res.json();
    if (!body?.exists || !body?.data) {
      if (force) await this.pushSync();
      return false;
    }
    if (force || !this.state.updatedAt || (body.updatedAt && body.updatedAt > this.state.updatedAt)) {
      const localSecrets = {
        aiApiKey: this.state.settings.aiApiKey,
        baleToken: this.state.settings.baleToken,
        syncUrl: this.state.settings.syncUrl,
        syncId: this.state.settings.syncId,
        syncPin: this.state.settings.syncPin
      };
      this.state = this._sanitizeState({
        ...getDefaultState(),
        ...body.data,
        updatedAt: body.updatedAt || new Date().toISOString(),
        settings: {
          ...getDefaultState().settings,
          ...(body.data.settings || {}),
          ...localSecrets
        }
      });
      this.save(true);
      return true;
    }
    return false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this.state);
  }

  uid(prefix = "id") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  // Settings
  updateSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this.save();
  }

  // Students
  upsertStudent(student) {
    const cleanId = typeof student.id === "string" && student.id.trim() ? student.id.trim() : "";
    if (cleanId) {
      const idx = this.state.students.findIndex((s) => s.id === cleanId);
      if (idx >= 0) {
        this.state.students[idx] = { ...this.state.students[idx], ...student, id: cleanId };
        this.save();
        return this.state.students[idx];
      }
    }
    const created = {
      stars: 0,
      usedSessions: 0,
      packageSessions: 8,
      avatarEmoji: "🌟",
      ...student,
      id: cleanId || this.uid("stu")
    };
    this.state.students.unshift(created);
    this.save();
    return created;
  }

  deleteStudent(id) {
    if (!id) return;
    this.state.students = this.state.students.filter((s) => s.id !== id);
    this.state.classes = this.state.classes.filter((c) => c.studentId !== id);
    this.save();
  }

  addStars(studentId, amount) {
    const stu = this.state.students.find((s) => s.id === studentId);
    if (!stu) return;
    stu.stars = Math.max(0, (stu.stars || 0) + amount);
    this.save();
  }

  logSessionForStudent(studentId) {
    const stu = this.state.students.find((s) => s.id === studentId);
    if (!stu) return;
    stu.usedSessions = (stu.usedSessions || 0) + 1;
    stu.stars = (stu.stars || 0) + 2;
    this.save();
  }

  renewStudentPackage(studentId, addSessions) {
    const stu = this.state.students.find((s) => s.id === studentId);
    if (!stu) return;
    stu.packageSessions = (stu.packageSessions || 0) + Number(addSessions || 0);
    this.save();
  }

  // Classes / Schedule
  addClassSession(cls) {
    const created = {
      status: "scheduled",
      duration: 45,
      ...cls,
      id: typeof cls.id === "string" && cls.id.trim() ? cls.id.trim() : this.uid("cls")
    };
    this.state.classes.push(created);
    this.save();
    return created;
  }

  addClassSessionsBulk(list) {
    const created = list.map((cls) => ({
      status: "scheduled",
      duration: 45,
      ...cls,
      id: typeof cls.id === "string" && cls.id.trim() ? cls.id.trim() : this.uid("cls")
    }));
    this.state.classes.push(...created);
    this.save();
    return created;
  }

  updateClassStatus(classId, status) {
    const cls = this.state.classes.find((c) => c.id === classId);
    if (!cls) return;
    const prevStatus = cls.status;
    cls.status = status;
    if (status === "done" && prevStatus !== "done") {
      const stu = this.state.students.find((s) => s.id === cls.studentId);
      if (stu) {
        stu.usedSessions = (stu.usedSessions || 0) + 1;
        stu.stars = (stu.stars || 0) + 2;
      }
    }
    this.save();
  }

  deleteClassSession(classId) {
    this.state.classes = this.state.classes.filter((c) => c.id !== classId);
    this.save();
  }

  // Flashcards
  addCardToDeck(deckId, card) {
    const deck = this.state.flashcardDecks.find((d) => d.id === deckId);
    if (!deck) return;
    deck.cards.push(card);
    this.save();
  }

  addDeck(deck) {
    const created = {
      id: this.uid("deck"),
      emoji: "📘",
      cards: [],
      ...deck
    };
    this.state.flashcardDecks.unshift(created);
    this.save();
    return created;
  }

  // Wheel
  setWheelItems(items) {
    this.state.wheelItems = items.filter((x) => x.trim().length > 0);
    this.save();
  }

  // Saved Lessons
  saveLesson(lesson) {
    this.state.savedLessons.unshift({
      id: this.uid("les"),
      createdAt: new Date().toISOString(),
      ...lesson
    });
    this.save();
  }

  deleteLesson(id) {
    this.state.savedLessons = this.state.savedLessons.filter((l) => l.id !== id);
    this.save();
  }

  saveLocalVoice(entry) {
    if (!Array.isArray(this.state.localVoiceHistory)) {
      this.state.localVoiceHistory = [];
    }
    const created = {
      id: this.uid("vh"),
      createdAt: new Date().toISOString().slice(0, 19),
      ...entry
    };
    this.state.localVoiceHistory.unshift(created);
    this.state.localVoiceHistory = this.state.localVoiceHistory.slice(0, 30);
    this.save();
    return created;
  }

  // Export / Import / Reset
  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !Array.isArray(parsed.students)) {
      throw new Error("Invalid backup format");
    }
    const defaults = getDefaultState();
    this.state = { ...defaults, ...parsed };
    this.save();
  }

  resetDemo() {
    const lang = this.state.settings.lang;
    this.state = getDefaultState();
    this.state.settings.lang = lang;
    this.save();
  }
}

export const store = new Store();
export { getTodayWeekdayKey };
