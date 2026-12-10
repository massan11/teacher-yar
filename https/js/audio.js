// Offline Web Audio sound effects & Web Speech English pronunciation

import { store } from "./store.js";

let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.14, type = "sine", delay = 0, gainPeak = 0.18) {
  if (!store.state.settings.soundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playStarSound() {
  playTone(587.33, 0.12, "triangle", 0, 0.2); // D5
  playTone(880.0, 0.2, "triangle", 0.08, 0.22); // A5
}

export function playFanfareSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => playTone(n, 0.2, "triangle", idx * 0.09, 0.22));
}

export function playTimerDoneSound() {
  playTone(659.25, 0.22, "sine", 0, 0.22);
  playTone(523.25, 0.22, "sine", 0.22, 0.22);
  playTone(659.25, 0.35, "sine", 0.44, 0.24);
}

export function playTickSound() {
  playTone(900, 0.04, "sine", 0, 0.06);
}

export function speakEnglish(text) {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.85; // Clear & kid-friendly pace
    utter.pitch = 1.05;
    window.speechSynthesis.speak(utter);
  } catch {
    // Graceful no-op if speech synthesis unavailable
  }
}
