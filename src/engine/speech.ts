import type { Accent } from "../types";

export const ACCENTS = ["US", "UK", "AU", "CA", "AUTO"] as const;
const spokenAccents = ["US", "UK", "AU", "CA"] as const;
const locales = { US: "en-US", UK: "en-GB", AU: "en-AU", CA: "en-CA" };
export const ACCENT_LABEL = { US: "美式口音", UK: "英式口音", AU: "澳式口音", CA: "加式口音", AUTO: "多國隨機" };

export function resolveAccent(accent: Accent, seed?: string): Exclude<Accent, "AUTO"> {
  if (accent !== "AUTO") return accent;
  if (seed === undefined) return spokenAccents[Math.floor(Math.random() * spokenAccents.length)];
  let hash = 0;
  for (const char of seed) hash = (Math.imul(31, hash) + char.codePointAt(0)!) >>> 0;
  return spokenAccents[hash % spokenAccents.length];
}

export function speechAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function speak(text: string, accent: Accent, slow: boolean, chinese = false, onError?: () => void) {
  if (!speechAvailable()) {
    onError?.();
    return;
  }
  const voiceLocale = chinese ? "zh-TW" : locales[resolveAccent(accent, text)];
  const synthesis = window.speechSynthesis;
  synthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = voiceLocale;
  speech.rate = slow ? 0.72 : 1;
  const voices = synthesis.getVoices();
  speech.voice = voices.find((voice) => voice.lang.toLowerCase().replace("_", "-") === voiceLocale.toLowerCase()) ?? null;
  speech.onerror = ({ error }) => {
    if (error !== "interrupted" && error !== "canceled") onError?.();
  };
  synthesis.speak(speech);
}

export function stopSpeech() {
  if (speechAvailable()) window.speechSynthesis.cancel();
}
