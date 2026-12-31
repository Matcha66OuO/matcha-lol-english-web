import type { Accent } from "../types";

export const ACCENTS = ["US", "UK", "AU", "CA", "AUTO"] as const;
const spokenAccents = ["US", "UK", "AU", "CA"] as const;
const locales = { US: "en-US", UK: "en-GB", AU: "en-AU", CA: "en-CA" };
export const ACCENT_LABEL = { US: "美式口音", UK: "英式口音", AU: "澳式口音", CA: "加式口音", AUTO: "多國隨機" };
let generation = 0;
let pausedByVisibility = false;
let pausedAt = 0;
// Total time the current play spent paused by backgrounding. The
// silent-drop guards measure wall-clock utterance duration, so a chunk
// issued just before backgrounding and silent-dropping on return looked
// like it had spoken for the whole hidden span and a counted play was
// charged for silence. Those guards subtract this (plus any pause still
// in progress) to measure audible time only.
let pausedAccumMs = 0;
function pausedMs() {
  return pausedAccumMs + (pausedByVisibility && pausedAt ? Date.now() - pausedAt : 0);
}
// A speak() is in flight (deferred, draining, waiting for voices,
// buffering, or speaking) until it finishes/fails/is stopped.
// pauseSpeech keys off this as well as the engine flags: backgrounding
// during the buffering window used to find an idle engine, arm nothing,
// and the utterance then started and played to a hidden page.
let speechActive = false;
let speechListener: ((active: boolean) => void) | undefined;
/** Background music steps aside for as long as a voice is speaking. */
export function onSpeech(listener: (active: boolean) => void) { speechListener = listener; }
function setSpeechActive(active: boolean) {
  speechActive = active;
  speechListener?.(active);
}
// Set once a bounded wait for the voice list ends with it still empty:
// engines that never populate getVoices() (some WebViews speak fine from
// u.lang alone) must not pay the wait on every tap.
let voicesWaitExhausted = false;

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

// Broken WebView engines can throw from getVoices()/cancel()/pause()
// instead of merely failing an utterance. Those throws used to escape
// inside speak()'s timers (or stopSpeech() in a navigation handler),
// hanging a counted play with no error callback -- and therefore no
// refund -- or aborting the tap that tried to stop narration. Every
// engine call below goes through these guards; a throw is treated as
// "no voices / nothing to cancel", and the utterance error paths and
// watchdog still report the failure to the caller.
function safeVoices(): SpeechSynthesisVoice[] {
  try { return window.speechSynthesis.getVoices() ?? []; } catch { return []; }
}
function safeCancel(synthesis: SpeechSynthesis) {
  try {
    synthesis.cancel();
    // Cancelling while paused can leave some engines stuck in the paused
    // state, which would silently swallow the next utterance.
    if (synthesis.paused) synthesis.resume();
  } catch { /* engine already broken; speak()/watchdog report it */ }
}

// Speaker labels carry the turn structure of a Part 3/4 passage: stripping
// them and pitching the whole passage by its first speaker made a
// woman/man conversation one indistinguishable voice, which removes a
// cue the real exam audio gives for free. Track the current speaker so
// each chunk is pitched for its own turn. A label only counts at the
// start of the text or after sentence punctuation, so "the manager:
// ..." inside a sentence is read as written, not swallowed as a turn.
// Unnumbered "Speaker:" labels real passages in the bank (Part 4 talks);
// requiring a number read the label itself aloud at the start of a
// counted play.
const SPEAKER_LABEL = /(^|[.!?。！？]["”]?\s*)(Woman|Man|Speaker(?: \d+)?|Announcement|Manager):\s*/gi;

function speakerPitch(label: string | null) {
  if (!label) return 1;
  if (/^woman$/i.test(label)) return 1.08;
  if (/^man$/i.test(label)) return 0.92;
  // Numbered speakers have no stated gender; alternate a small shift so
  // consecutive turns are still audibly two people.
  const numbered = /^speaker (\d+)$/i.exec(label);
  if (numbered) return Number(numbered[1]) % 2 ? 1.05 : 0.95;
  return 1;
}

export function chunks(text: string) {
  // Protect decimal points and dotted abbreviations from the sentence
  // splitter: "4.5 percent" / "U.S. dollars" split at the dot made the
  // engine read two fragments ("four. five percent"), which in a counted
  // listening play is simply wrong audio. Placeholder is restored below.
  // Abbreviation periods become placeholders, not deletions: stripping
  // them left "Mr Smith" / "No 5" for the engine to guess at, while the
  // restored period lets it expand the abbreviation itself. "No." before
  // a digit is the number sign, which engines read as the word "no".
  const clean = text.replace(/\bNo\.(?=\s*\d)/g, "number")
    .replace(/\b(Mr|Ms|Mrs|Dr|St|No|approx|Fig|Dept|Inc|Ltd|vs|Jr|Sr|Prof|Capt|Rev|Hon|Univ|Assn|Bros|Corp)\./g, "$1\u0001")
    .replace(/(\d)\.(\d)/g, "$1\u0001$2")
    .replace(/\b(?:Ph\.D|Ed\.D|M\.D|B\.A|M\.A|B\.S|M\.S)\./g, (match) => match.replaceAll(".", "\u0001"))
    .replace(/\b(?:[A-Za-z]\.){2,}/g, (match) => match.replaceAll(".", "\u0001"))
    .replace(/\b([A-Z])\.(?=\s+[A-Z])/g, "$1\u0001")
    .replace(/\s+/g, " ").trim();
  // Split into speaker turns first, then sentences within each turn.
  const turns: { pitch: number; text: string }[] = [];
  let speaker: string | null = null;
  let cursor = 0;
  for (const match of clean.matchAll(SPEAKER_LABEL)) {
    const before = clean.slice(cursor, match.index + match[1].length).trim();
    if (before) turns.push({ pitch: speakerPitch(speaker), text: before });
    speaker = match[2];
    cursor = match.index + match[0].length;
  }
  const tail = clean.slice(cursor).trim();
  if (tail) turns.push({ pitch: speakerPitch(speaker), text: tail });
  if (!turns.length) turns.push({ pitch: 1, text: clean });
  const out: { text: string; pitch: number }[] = [];
  for (const turn of turns) {
    // Repeated terminal punctuation stays with its sentence: "..." /
    // "?!" split per character queued punctuation-only utterances
    // ("." chunks) between the real ones, which engines pause on or
    // read aloud in the middle of a counted passage.
    const parts = turn.text.match(/[^.!?。！？]+(?:[.!?。！？]+)?/g) ?? [turn.text];
    for (const part of parts) {
      let rest = part.trim();
      while (rest.length > 180) {
        // Chinese clauses have no spaces: without ，、； as cut points a
        // long Chinese chunk was sliced mid-clause at exactly 180 chars.
        const cut = Math.max(
          rest.lastIndexOf(", ", 180), rest.lastIndexOf(" ", 180),
          rest.lastIndexOf("，", 180), rest.lastIndexOf("、", 180), rest.lastIndexOf("；", 180),
        );
        out.push({ text: rest.slice(0, cut > 60 ? cut + 1 : 180).trim(), pitch: turn.pitch });
        rest = rest.slice(cut > 60 ? cut + 1 : 180).trim();
      }
      if (rest) out.push({ text: rest, pitch: turn.pitch });
    }
  }
  // Drop punctuation-only chunks ("...", "?!"): nothing speakable in
  // them, and their instant onend only added pauses. A text with no
  // speakable chunk at all returns [] and speak() fails it unstarted
  // instead of "finishing" silence that a caller would charge for.
  return out.map((chunk) => ({ ...chunk, text: chunk.text.replaceAll("\u0001", ".") }))
    .filter((chunk) => /[\p{L}\p{N}]/u.test(chunk.text));
}

// Within a locale tier the engine's list order is not a quality order:
// macOS/iOS list novelty voices (Albert, Bad News, Zarvox, the Eloquence
// set) as ordinary local en-US voices, and picking the first local match
// could narrate a counted listening passage in a joke voice. Rank by
// known-natural names and the platform default, novelty last. This only
// reorders within a tier; the local/accent tiering below is unchanged.
// Eddy/Flo/Reed/Sandy/Shelley/Grandma/Grandpa/Rocko are not novelty
// voices: on current iOS/macOS they are the Siri voice variants, among
// the most natural on the device. Listing them as novelty demoted the
// best voice below robotic legacy ones on exactly the phones most
// learners use.
const NOVELTY_VOICE = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eloquence|fred|good news|hysterical|junior|kathy|organ|princess|ralph|trinoids|whisper|zarvox)\b/i;
const NATURAL_VOICE = /natural|neural|premium|enhanced|siri|google|microsoft (aria|jenny|guy|ana|christopher|eric|michelle|roger|steffan)|samantha|karen|daniel|moira|tessa|fiona|serena|arthur|martha|eddy|flo|reed|sandy|shelley|grandma|grandpa|rocko|mei-jia|meijia|ting-ting|sin-ji/i;
function voiceScore(voice: SpeechSynthesisVoice) {
  let score = 0;
  if (voice.default) score += 4;
  if (NATURAL_VOICE.test(voice.name)) score += 3;
  if (NOVELTY_VOICE.test(voice.name)) score -= 8;
  return score;
}
function ranked(voices: SpeechSynthesisVoice[]) {
  // Stable sort: equal scores keep the engine's own order.
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a));
}

function pickVoice(locale: string, localOnly = false) {
  const voices = safeVoices();
  const norm = (v: string) => v.trim().toLowerCase().replaceAll("_", "-");
  const language = norm(locale).split("-")[0];
  const exact = ranked(voices.filter((v) => norm(v.lang) === norm(locale)));
  // Some Android/WebView engines report a bare language tag ("en"/"zh")
  // with no region: requiring "en-" dropped those voices entirely, so
  // an offline play could pick a network voice over the on-device bare
  // one (or fall through to the engine default) and fail instead.
  const sameLanguage = ranked(voices.filter((v) =>
    norm(v.lang) === language || norm(v.lang).startsWith(language + "-")));
  const localExact = exact.find((v) => v.localService);
  const localSameLanguage = sameLanguage.find((v) => v.localService);
  // Novelty voices lose to any intelligible alternative, not only
  // within their own tier: ranked() alone still let a local en-AU joke
  // voice (or a network exact-accent one) shadow a natural local en-US
  // voice, narrating a counted passage unintelligibly. They remain the
  // last resort when nothing else exists.
  const nonNovelty = (list: SpeechSynthesisVoice[]) =>
    list.filter((v) => !NOVELTY_VOICE.test(v.name));
  const cleanExact = nonNovelty(exact);
  const cleanSame = nonNovelty(sameLanguage);
  const cleanLocalExact = cleanExact.find((v) => v.localService);
  const cleanLocalSame = cleanSame.find((v) => v.localService);
  if (localOnly) return cleanLocalExact ?? cleanLocalSame ?? localExact ?? localSameLanguage ?? null;
  // Prefer an on-device voice at each tier: Chrome's network voices fail
  // outright offline (a counted play then errors instead of speaking),
  // while a local voice of the right accent keeps working in airplane mode.
  // Offline, accent fidelity loses to speaking at all: a network-only
  // en-AU/en-CA voice must not shadow a local en-US one. Online the exact
  // accent wins, and speak() retries with a local voice if the network
  // voice then fails before starting (captive portal, dropped link).
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return cleanLocalExact ?? cleanLocalSame ?? cleanExact[0] ?? cleanSame[0]
      ?? localExact ?? localSameLanguage ?? exact[0] ?? sameLanguage[0] ?? null;
  return cleanLocalExact ?? cleanExact[0] ?? cleanLocalSame ?? cleanSame[0]
    ?? localExact ?? exact[0] ?? localSameLanguage ?? sameLanguage[0] ?? null;
}

// Started/failed callbacks let the caller charge a counted 990 listening
// play only once audio provably begins: a network voice can buffer for
// seconds after the tap, and charging at tap time let a second tap during
// that silence burn the other play on one actual listen. onStarted fires
// exactly once, at the first proof of audible start (onstart, onboundary,
// or the watchdog's speaking flag for a local/default voice -- a network
// voice's flag only proves buffering, so it never counts as proof here).
// onFailed receives whether any audio was actually heard: a play that failed
// before speaking was never charged (and is refundable if onStarted
// charged it before an impossibly fast silent-drop onend proved
// nothing was heard), but one that already played, even partly, must
// not be refunded, or a mid-passage engine error would grant a free
// extra listen. onEnded fires
// once when the whole queue finishes without failure; engines that speak
// without ever firing onstart/onboundary are only proven to have played
// then (the silent-drop guards below keep instant silent "ends" on the
// failure path instead). A superseded speak() (newer speak/stopSpeech)
// fires none of them.
export type SpeechCallbacks = {
  onStarted?: () => void;
  onFailed?: (partial: boolean) => void;
  onEnded?: () => void;
};
let recording: { stop(): void; pause(): void; resume(): void } | undefined;

export function speakListening(url: string | undefined, text: string, accent: Accent, slow: boolean | number,
  options: string | null, hooks: SpeechCallbacks) {
  const fallback = () => speak(text, accent, slow, false, hooks);
  if (!url || typeof Audio === "undefined") return fallback();
  stopSpeech();
  const mine = generation;
  let audio: HTMLAudioElement;
  try {
    audio = new Audio(url);
    audio.playbackRate = typeof slow === "number" ? slow : slow ? 0.72 : 1;
    audio.preservesPitch = true;
    if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;
  } catch { return fallback(); }

  setSpeechActive(true);
  let started = false;
  let paused = false;
  let attempt = 0;
  let timer: number | undefined;
  const stop = () => {
    attempt++;
    window.clearTimeout(timer);
    audio.onplaying = audio.onended = audio.onerror = audio.onwaiting = null;
    recording = undefined;
    setSpeechActive(false);
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  };
  const settle = (success: boolean) => {
    if (mine !== generation || !speechActive) return;
    stop();
    if (!started) return fallback();
    if (!success) return hooks.onFailed?.(true);
    if (!options) return hooks.onEnded?.();
    // The prompt already charged this play. Even an unstarted option
    // failure is partial, and option starts must never charge again.
    speak(options, accent, slow, false, {
      onEnded: hooks.onEnded,
      onFailed: () => hooks.onFailed?.(true),
    });
  };
  const watch = () => {
    window.clearTimeout(timer);
    if (!paused) timer = window.setTimeout(() => settle(false), 10000);
  };
  const play = () => {
    const current = ++attempt;
    watch();
    try {
      void audio.play()?.catch(() => {
        // Pausing during loading rejects the old play promise.
        if (current === attempt) settle(false);
      });
    } catch { settle(false); }
  };
  audio.onplaying = () => {
    if (paused || mine !== generation) return;
    window.clearTimeout(timer);
    if (started) return;
    started = true;
    hooks.onStarted?.();
  };
  audio.onwaiting = watch;
  audio.onerror = () => settle(false);
  audio.onended = () => settle(true);
  recording = {
    stop,
    pause() {
      paused = true;
      attempt++;
      window.clearTimeout(timer);
      audio.pause();
    },
    resume() {
      if (!paused) return;
      paused = false;
      play();
    },
  };
  if (typeof document !== "undefined" && document.hidden) recording.pause();
  else play();
}

export function speak(text: string, accent: Accent, slow: boolean | number, chinese = false,
  callbacks?: SpeechCallbacks | ((partial: boolean) => void)) {
  recording?.stop();
  // Plain-function form kept for uncounted pronunciation buttons, which
  // only need the failure signal.
  const hooks: SpeechCallbacks = typeof callbacks === "function" ? { onFailed: callbacks } : callbacks ?? {};
  if (!speechAvailable() || !text.trim()) {
    // A new speak() supersedes the old one even when it cannot play:
    // returning early left the previous narration running and its
    // callbacks live, so a counted play could still charge after the
    // caller had already been told this tap failed.
    generation++;
    setSpeechActive(false);
    pausedByVisibility = false;
    pausedAt = 0;
    pausedAccumMs = 0;
    if (speechAvailable()) safeCancel(window.speechSynthesis);
    hooks.onFailed?.(false);
    return;
  }
  const locale = chinese ? "zh-TW" : locales[resolveAccent(accent, text)];
  const synthesis = window.speechSynthesis;
  const mine = ++generation;
  setSpeechActive(true);
  pausedByVisibility = false;
  pausedAt = 0;
  pausedAccumMs = 0;
  safeCancel(synthesis);
  const queue = chunks(text);
  if (!queue.length) {
    // Punctuation-only text: fail unstarted (never charged) rather
    // than letting finish() report a silent "play" as ended.
    setSpeechActive(false);
    hooks.onFailed?.(false);
    return;
  }
  const totalChars = queue.reduce((sum, chunk) => sum + chunk.text.length, 0);
  let index = 0; let started = false; let failed = false; let ended = false;
  // A chunk that ended after a plausible speaking duration: proof some
  // audio was actually heard, distinct from `started` (an onstart /
  // boundary / speaking-flag proof). Engines with a missing voice can
  // fire onstart and then onend almost instantly with no audio at all;
  // `started` alone then charged a counted play for silence and blocked
  // the local-voice retry. The silent-drop paths below key their
  // partial/refund decision off heardChunk instead.
  let heardChunk = false;
  let firstIssuedAt = 0;
  let pausedAtFirstIssue = 0;
  // Separate retry budgets: a voices-still-loading retry must not spend
  // the local-voice retry (the voice that then loads may be a network
  // voice that fails on a dropped link), or vice versa.
  let localRetried = false; let voicesRetried = false;
  let forceLocalVoice = false;
  // The voice is pinned for the whole passage once first picked:
  // re-picking per chunk let the speaker (and accent) switch
  // mid-conversation when the voice list finished loading or the
  // network dropped between chunks and a different tier won. The
  // pre-start retries below clear the pin to re-pick deliberately.
  let pinnedVoice: SpeechSynthesisVoice | null | undefined;
  let drainDeadline = 0;
  const reportError = (partial = started || heardChunk) => {
    // Exactly one failure callback per speak(): the caller settles a
    // counted play from it, and a second callback must never double-refund.
    // `partial` defaults to the started/heard proof; the silent-drop paths
    // pass heardChunk, because an onstart followed by an impossibly
    // fast onend proves the opposite -- nothing was heard, so a charge
    // already taken at onStarted must be refundable.
    if (failed || ended || mine !== generation) return;
    failed = true;
    setSpeechActive(false);
    hooks.onFailed?.(partial);
  };
  const notifyStarted = () => {
    // A late onstart/onboundary from an utterance the watchdog already
    // settled as failed (engine ignored cancel and started afterwards,
    // or the pre-retry attempt surfacing over its local-voice retry)
    // must not charge a play that was already reported unstarted.
    if (started || failed || ended || mine !== generation) return;
    started = true;
    hooks.onStarted?.();
  };
  const finish = () => {
    if (ended || failed || mine !== generation) return;
    ended = true;
    setSpeechActive(false);
    // Whole-play silent drop: the queue "finished" far faster than the
    // text could be spoken and no chunk ever ended after a plausible
    // duration. That is silence, not a listen, even when onstart fired:
    // report the unstarted failure so it is never charged (or is
    // refunded if onStarted already charged it). No minimum length:
    // formal Part 2 questions run under the old 24-char floor ("Why
    // does the man call?" is 21), and an instant onend for one was
    // reported as a completed listen and charged. The 20ms/char bound
    // is 50 chars/sec -- far faster than any voice speaks, short
    // chunks included -- so it cannot false-fire on real speech.
    // Cancel first in case an engine fired premature onends while
    // audio continues -- a refunded play must not keep playing free.
    if (!heardChunk && firstIssuedAt &&
        Date.now() - firstIssuedAt - (pausedMs() - pausedAtFirstIssue) < totalChars * 20) {
      ended = false;
      safeCancel(synthesis);
      reportError(false);
      return;
    }
    hooks.onEnded?.();
  };
  const next = () => {
    if (mine !== generation || failed) return;
    if (index >= queue.length) { finish(); return; }
    // A chunk boundary (or the deferred first chunk) landing while the page
    // is hidden waits for the foreground instead of playing to nobody;
    // stopSpeech/a newer speak() supersedes it via the generation check.
    if (typeof document !== "undefined" && document.hidden) {
      window.setTimeout(next, 250);
      return;
    }
    // Drain before the first chunk: cancel() is not synchronous on iOS,
    // and issuing speak() while the previous utterance is still winding
    // down queues this play behind it (late start, or the watchdog
    // attributing the old utterance's `speaking` flag to this chunk and
    // denying a refund for audio that never played). Re-cancel and poll
    // briefly; after the deadline speak anyway rather than hang a
    // counted play on an engine that never clears its flags.
    if (!started && index === 0 && (synthesis.speaking || synthesis.pending)) {
      if (!drainDeadline) drainDeadline = Date.now() + 1200;
      if (Date.now() < drainDeadline) {
        safeCancel(synthesis);
        window.setTimeout(next, 120);
        return;
      }
      safeCancel(synthesis);
    }
    // Voice list still loading (first tap after launch on Chrome/Android):
    // speaking blind lets the engine pick its default voice, which can be
    // the wrong language or a network voice that then fails -- a counted
    // play burned or refunded when waiting a beat would have let
    // pickVoice choose a local voice of the right accent. Bounded, and
    // only until the list first populates (or proves it never will).
    if (!started && index === 0 && !voicesWaitExhausted && safeVoices().length === 0) {
      let waitArmed = true;
      // A voiceschanged with the list still empty is not the list
      // arriving: some engines fire it once during startup before
      // populating, and proceeding then spoke blind AND marked the wait
      // exhausted for the whole session. Only a populated list or the
      // bounded timeout ends the wait. It stays short for responsiveness;
      // the caller's counted-play guard now runs until onStarted/onFailed,
      // so this wait can no longer let a second tap burn a formal play.
      const proceed = (timedOut: boolean) => {
        if (!waitArmed) return;
        if (!timedOut && safeVoices().length === 0) return;
        waitArmed = false;
        synthesis.removeEventListener("voiceschanged", onVoices);
        if (safeVoices().length === 0) voicesWaitExhausted = true;
        if (mine === generation && !failed) next();
      };
      const onVoices = () => proceed(false);
      synthesis.addEventListener("voiceschanged", onVoices);
      window.setTimeout(() => proceed(true), 500);
      return;
    }
    const chunk = queue[index++];
    const chunkText = chunk.text;
    const u = new SpeechSynthesisUtterance(chunkText);
    u.lang = locale; u.rate = typeof slow === "number" ? slow : slow ? 0.72 : 0.96; u.pitch = chunk.pitch;
    // A stale/broken voice object can throw on assignment in some
    // WebViews; falling back to the engine default for u.lang beats
    // hanging the counted play inside this timer.
    if (pinnedVoice === undefined) {
      try { pinnedVoice = pickVoice(locale, forceLocalVoice); } catch { pinnedVoice = null; }
    }
    try { u.voice = pinnedVoice; } catch { u.voice = null; pinnedVoice = null; }
    // One pre-start retry with an on-device voice: Chrome's network
    // voices (often the only en-AU/en-CA option) fail outright when the
    // link drops or a captive portal intercepts, and the counted play
    // then errored + refunded even though a local voice could have
    // spoken it. Only for a chunk provably unheard (before any audio
    // started, or the silent-drop duration guard below), so the retry
    // can never replay heard content for free.
    const retryWithLocalVoice = (allowAfterStart = false) => {
      if ((started && !allowAfterStart) || localRetried || !u.voice || u.voice.localService) return false;
      if (!pickVoice(locale, true)) return false;
      localRetried = true; forceLocalVoice = true; pinnedVoice = undefined; index--;
      // The retry is a fresh attempt: the whole-play silent-drop clock
      // and the drain deadline must measure it, not the failed attempt's
      // buffering/watchdog wait. Without this a local retry that then
      // silent-dropped in small chunks "finished" at a plausible total
      // duration and was charged as played, and the expired drain
      // deadline let it queue behind the cancelled attempt unchecked.
      firstIssuedAt = 0; drainDeadline = 0;
      window.setTimeout(() => { if (mine === generation && !failed) next(); }, 30);
      return true;
    };
    const retryAfterVoicesLoad = (allowAfterStart = false) => {
      if ((started && !allowAfterStart) || voicesRetried) return false;
      voicesRetried = true; pinnedVoice = undefined; index--;
      firstIssuedAt = 0; drainDeadline = 0; // fresh attempt, as above
      // voiceschanged and the fallback timer race: whichever fires first
      // retries, the other must be disarmed. Leaving both armed let the
      // loser call next() again mid-queue, silently skipping a chunk.
      // An empty-list voiceschanged does not count as the list arriving
      // (see the first-chunk wait), and the fallback stays short so a
      // counted play is not left pending longer than necessary.
      let retryArmed = true;
      const retry = (timedOut: boolean) => {
        if (!retryArmed) return;
        if (!timedOut && safeVoices().length === 0) return;
        retryArmed = false;
        synthesis.removeEventListener("voiceschanged", onVoices);
        if (mine === generation && !failed) next();
      };
      const onVoices = () => retry(false);
      synthesis.addEventListener("voiceschanged", onVoices);
      window.setTimeout(() => retry(true), 500);
      return true;
    };
    // Engines occasionally fire both onerror and onend for one utterance;
    // settle once so the queue cannot advance past a chunk (or advance
    // after an error already stopped playback).
    let settled = false;
    let chunkStarted = false;
    const markStarted = () => {
      if (settled || failed || ended || mine !== generation) return;
      chunkStarted = true; notifyStarted();
    };
    u.onstart = markStarted;
    // Some Android engines skip onstart but fire boundary events; without
    // this a mid-passage error would look unstarted and wrongly refund.
    u.onboundary = () => {
      markStarted();
      // pause() is unreliable on iOS: boundary progress well after
      // pauseSpeech, while still hidden, means the engine ignored the
      // pause and the passage is playing to nobody (and the queue would
      // keep advancing behind the frozen clock). Stop it and report the
      // partial play instead of silently losing the rest; the grace
      // window lets a boundary queued just before backgrounding land
      // without killing a legitimately paused utterance.
      if (!settled && mine === generation && pausedByVisibility &&
          typeof document !== "undefined" && document.hidden &&
          Date.now() - pausedAt > 800) {
        settled = true;
        safeCancel(synthesis);
        reportError();
      }
    };
    let spokenAt = 0;
    let pausedAtIssue = 0;
    u.onend = () => {
      if (settled || mine !== generation) return;
      settled = true;
      const audibleMs = Date.now() - spokenAt - (pausedMs() - pausedAtIssue);
      // Silent drop: some iOS/Android engines fire onend almost
      // immediately with no audio (voice not downloaded, stale audio
      // session) -- with no onstart, or with an onstart/boundary that
      // proves nothing audible followed. Advancing the queue then
      // burned a counted play on silence, and gating this guard on
      // !chunkStarted let the onstart variant charge at onStarted and
      // "finish" the whole passage in milliseconds. A real utterance
      // cannot finish this fast at any length (50 chars/sec; even a
      // 21-char Part 2 question needs well over its 420ms bound), and
      // engines that skip onstart but do speak take far longer, so
      // the duration guard cannot false-fire on real speech. The old
      // 24-char floor exempted exactly those short formal questions
      // and short opening sentences of a passage: an instant silent
      // onend advanced the queue (or ended the play) and charged it.
      if (audibleMs < chunkText.length * 20) {
        // The duration guard proves THIS chunk was never heard, so the
        // local-voice retry is safe even mid-passage and even after
        // onstart: gating it on the whole play being unstarted meant a
        // network voice dying on chunk 3 of a counted passage reported
        // a partial failure (no refund, rest of the passage lost)
        // although an on-device voice could have spoken the unheard
        // chunk. The explicit-error and watchdog paths keep the
        // unstarted gate: there the chunk may have played without
        // firing onstart, and retrying it would replay heard content
        // for free. Cancel before retry/report in case the onend was
        // premature and audio is in fact continuing underneath: the
        // retry must not queue behind it (hearing the chunk twice)
        // and a refunded failure must not keep playing for free.
        safeCancel(synthesis);
        if (retryWithLocalVoice(true)) return;
        if (safeVoices().length === 0 && retryAfterVoicesLoad(true)) return;
        reportError(heardChunk);
        return;
      }
      // Plausible duration for its length (same 50 chars/sec bound, so
      // a short chunk ending instantly does not count): some audio was
      // heard, whatever the start proofs did. Report it as the start
      // proof now, not only at onEnded: an engine that never fires
      // onstart/onboundary otherwise left a heard first chunk
      // uncharged (pending guard expiring mid-passage, re-tap
      // superseding it), and a failure on a later chunk then settled
      // as unstarted -- a free partial listen of a counted play.
      if (audibleMs >= chunkText.length * 20) { heardChunk = true; notifyStarted(); }
      next();
    };
    u.onerror = ({ error }) => {
      if (settled || mine !== generation) return;
      settled = true;
      // No interrupted/canceled exemption: our own cancel() is always
      // preceded by a generation bump (speak/stopSpeech), so either error
      // reaching this generation is an external interruption (call, Siri,
      // audio-session loss). Swallowing it silently ate a counted play
      // with no refund and no error shown.
      if (!started && error !== "interrupted" && error !== "canceled") {
        if (safeVoices().length === 0 && retryAfterVoicesLoad()) return;
        if (retryWithLocalVoice()) return;
      }
      reportError();
    };
    spokenAt = Date.now();
    pausedAtIssue = pausedMs();
    if (!firstIssuedAt) { firstIssuedAt = spokenAt; pausedAtFirstIssue = pausedAtIssue; }
    // Engine already speaking/pending as this chunk is issued means the
    // flag belongs to a previous utterance the drain could not clear
    // (zombie engine): the watchdog must not attribute it to this chunk.
    const staleSpeaking = synthesis.speaking || synthesis.pending;
    try {
      synthesis.speak(u);
    } catch {
      // A synchronous throw (broken voice object, engine in a bad state)
      // inside the timer would otherwise hang a counted play with no
      // error callback and no refund. The throw proves this chunk was
      // never issued, so the local-voice retry is safe even
      // mid-passage, exactly as in the silent-drop branch; cancel
      // first in case the engine queued anything before throwing.
      if (!settled && mine === generation) {
        settled = true;
        safeCancel(synthesis);
        if (!retryWithLocalVoice(true)) reportError();
      }
      return;
    }
    // Watchdog: iOS/Android engines sometimes accept speak() and then fire
    // nothing at all (stale audio session, voice still downloading). A
    // counted play must not hang silently: if nothing is speaking or
    // pending a few seconds in, report the failure so it can be refunded.
    // A chunk that starts but never ends (the Chrome stuck-paused bug)
    // gets resumed while visible, and only reported after a generous
    // duration estimate so a legitimately slow voice is never cut off.
    // CJK characters carry a syllable each and speak at roughly half the
    // chars/sec of English: counting them once made the stuck-utterance
    // limit cut a healthy long Chinese chunk (180 chars at slow rate
    // needs ~50s, the old limit allowed ~43s).
    const cjkChars = chunkText.match(/[\u3400-\u9fff]/g)?.length ?? 0;
    const maxMs = ((chunkText.length + cjkChars) / (8 * u.rate) + 20) * 1000;
    // Count visible time only: a long background pause (timers throttled,
    // narration paused by visibility) must not trip the stuck-utterance
    // limit the moment the user returns.
    let visibleMs = 0;
    let lastCheck = Date.now();
    const watch = () => {
      if (settled || mine !== generation || failed) return;
      const now = Date.now();
      if (typeof document !== "undefined" && document.hidden) {
        lastCheck = now;
        // Boundary events are not universal: an engine that ignored
        // pauseSpeech and keeps speaking to the hidden page (speaking
        // set, paused clear, well past the pause grace window) is
        // stopped and reported partial here too, instead of playing
        // the chunk to nobody behind the frozen clock. A network voice
        // still buffering proves nothing, so it reports unstarted; a
        // local/default voice's speaking flag is the same start proof
        // the visible watchdog already trusts.
        if (pausedByVisibility && now - pausedAt > 800 &&
            synthesis.speaking && !synthesis.paused) {
          if (!chunkStarted && (!u.voice || u.voice.localService)) markStarted();
          settled = true;
          safeCancel(synthesis);
          reportError();
          return;
        }
        window.setTimeout(watch, 1000);
        return;
      }
      // Cap one tick's contribution: device sleep or a long main-thread
      // stall while visible froze both timers and narration, and the
      // wall-clock gap on wake tripped the stuck-utterance limit and
      // cancelled a healthy play. Ticks are scheduled 1s apart, so a
      // larger gap is frozen time, not speaking time.
      visibleMs += Math.min(now - lastCheck, 2000);
      lastCheck = now;
      // The speaking flag alone is weak evidence audio started: a network
      // voice sets it while buffering (then errors having said nothing),
      // and a stale flag belongs to the previous utterance. Trusting
      // either marked the play partial and swallowed the refund. A local
      // (or engine-default) voice does not buffer, so its flag still
      // covers engines that skip onstart; a network voice must prove
      // start via onstart/onboundary.
      if (synthesis.speaking && !staleSpeaking && (!u.voice || u.voice.localService)) markStarted();
      // Resume on every visible tick, not only when the paused flag is
      // set or the chunk already started: Chrome stalls long utterances
      // (~15s, which a 180-char chunk at slow speed exceeds) without
      // always reporting paused, and an utterance paused by
      // backgrounding before it started can stay internally paused
      // with the flag clear -- the old started/paused conditions left
      // that play hanging until the 12s not-started watchdog failed
      // and refunded it. A periodic resume() is the established
      // keep-alive and a no-op on a speaking, unpaused engine.
      // Never while pausedByVisibility: that pause is ours to undo on
      // foreground, and the hidden branch above already returned.
      if (!pausedByVisibility) {
        try { synthesis.resume(); } catch { /* watchdog still reports */ }
      }
      const elapsed = visibleMs;
      if (!chunkStarted && elapsed > 4000 &&
          (!synthesis.speaking && !synthesis.pending || elapsed > 12000)) {
        settled = true;
        // Cancel so a late-starting engine cannot begin speaking after
        // the caller has already settled this play as unstarted/failed.
        safeCancel(synthesis);
        // A network voice that never starts gets the same one local-voice
        // retry as an explicit error, instead of an immediate refund; an
        // engine whose voice list was still empty gets the voices-loaded
        // retry the explicit-error path already had.
        if (safeVoices().length === 0 && retryAfterVoicesLoad()) return;
        if (retryWithLocalVoice()) return;
        reportError();
        return;
      }
      if (elapsed > maxMs) {
        settled = true;
        safeCancel(synthesis);
        reportError();
        return;
      }
      window.setTimeout(watch, 1000);
    };
    window.setTimeout(watch, 1000);
  };
  // iOS/Chrome may ignore speak() immediately after cancel(); defer a tick.
  window.setTimeout(next, 30);
}

export function stopSpeech() {
  recording?.stop();
  generation++;
  setSpeechActive(false);
  pausedByVisibility = false;
  pausedAt = 0;
  pausedAccumMs = 0;
  if (speechAvailable()) safeCancel(window.speechSynthesis);
}

// Whether a speak() is still in flight (buffering, speaking, or paused
// by backgrounding). Callers guarding a counted play against re-taps
// use it to tell a live play from one superseded outside their card
// (stopSpeech/a newer speak), whose callbacks will never arrive.
export function speechBusy() {
  return speechActive;
}

// Backgrounding pauses narration instead of letting it play to nobody (or
// finish while the countdown is frozen); returning resumes the same
// utterance. Only pause an actively speaking engine: pausing an idle one
// leaves some browsers stuck paused for the next utterance.
export function pauseSpeech() {
  if (recording) return recording.pause();
  if (!speechAvailable()) return;
  const synthesis = window.speechSynthesis;
  const engineBusy = synthesis.speaking || synthesis.pending;
  // Arm for an in-flight speak() even when the engine still looks idle
  // (deferred/draining/buffering): that utterance can start after the
  // page hides, and without the arm neither the boundary check nor the
  // watchdog's hidden branch would stop it playing to nobody. Pausing
  // an idle engine is still avoided (stuck-paused risk); only the arm
  // is recorded, and resumeSpeech/watchdog clear it on return.
  if (!engineBusy && !speechActive) return;
  if (engineBusy && !synthesis.paused) {
    // Record the pause even if pause() itself throws: the boundary
    // check in speak() keys off pausedByVisibility to stop an engine
    // that keeps narrating to a hidden page.
    try { synthesis.pause(); } catch { /* boundary check still guards */ }
  }
  if (!pausedByVisibility) {
    pausedByVisibility = true;
    pausedAt = Date.now();
  }
}

export function resumeSpeech() {
  if (recording) return recording.resume();
  if (!pausedByVisibility) return;
  if (pausedAt) pausedAccumMs += Date.now() - pausedAt;
  pausedByVisibility = false;
  pausedAt = 0;
  if (speechAvailable() && window.speechSynthesis.paused) {
    try { window.speechSynthesis.resume(); } catch { /* watchdog resumes */ }
  }
}
