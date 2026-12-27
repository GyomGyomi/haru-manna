import { store } from '../store.js';

let ctx;
function play(notes) {
  if (!store.prefs.sound) return;
  try {
    ctx ??= new AudioContext();
    ctx.resume();
    notes.forEach(([freq, at, dur]) => {
      const t = ctx.currentTime + at;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur);
    });
  } catch { /* 소리를 못 내는 환경 */ }
}
export const chime = {
  right: () => play([[659, 0, 0.18], [988, 0.09, 0.32]]),
  wrong: () => play([[294, 0, 0.28]]),
  done: () => play([[523, 0, 0.3], [659, 0.14, 0.3], [784, 0.28, 0.3], [1047, 0.42, 0.7]]),
};

// 본문 소리 내어 읽기 (기기에 있는 한국어 음성)
const synth = globalThis.speechSynthesis;
export const canSpeak = () => !!synth && synth.getVoices().some((v) => v.lang.toLowerCase().startsWith('ko'));
export function onVoicesReady(fn) {
  synth?.addEventListener?.('voiceschanged', fn, { once: true });
}
export function speak(text, onEnd) {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  u.voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('ko')) ?? null;
  u.rate = 0.95;
  if (onEnd) u.onend = onEnd;
  synth.speak(u);
}
export const hush = () => synth?.cancel();
