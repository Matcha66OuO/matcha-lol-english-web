import type { Accent } from "../types";

export function speechAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function speak(text: string, accent: Accent, slow: boolean, chinese = false, onError?: () => void) {
  if (!speechAvailable()) {
    onError?.();
    return;
  }
  const voiceLocale = chinese ? "zh-TW" : accent === "US" ? "en-US" : "en-GB";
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
