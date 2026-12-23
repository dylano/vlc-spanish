import { readDictationVoice } from "./local.ts";

/**
 * Spanish read aloud by the device's own text-to-speech (the Web Speech API's
 * speechSynthesis). No server and no cost: each phone has its own voices, so
 * which one is used, and how it sounds, depends on the phone.
 */

/** The part of a SpeechSynthesisVoice that choosing one needs. */
export interface VoiceLike {
  name: string;
  lang: string;
  localService: boolean;
  voiceURI?: string;
  default?: boolean;
}

/**
 * Dictation's Slower, a notch further down with each press (2026-12-23), then
 * staying at the last. The first was picked by ear on the Voice Test page
 * (2026-12-11); below the last, voices start to drag and smear.
 */
export const SLOWER_RATES = [0.6, 0.45, 0.35] as const;

/** Whether this browser can speak at all. */
export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** A voice's language as a tag: Android names some es_ES, with an underscore. */
function languageTag(voice: VoiceLike): string {
  return voice.lang.replace("_", "-").toLowerCase();
}

/**
 * Apple's character voices, on Macs and iPhones in every language, listed before
 * the real ones and robotic to hear: Eddy (Spanish (Spain)), Grandma, Rocko.
 */
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;

/** Whether a voice is one of Apple's character voices. */
export function isNoveltyVoice(voice: VoiceLike): boolean {
  return NOVELTY.test(voice.name);
}

/**
 * How good an Apple voice sounds, best first, from the quality its id or name
 * carries: Mónica comes as super-compact (tiny and robotic, what a Mac has until
 * a better one is downloaded), compact, enhanced and premium. Voices that say
 * nothing (Android's, Google's) count with compact.
 */
function quality(voice: VoiceLike): number {
  const label = `${voice.voiceURI ?? ""} ${voice.name}`.toLowerCase();
  if (label.includes("premium")) return 0;
  if (label.includes("enhanced")) return 1;
  if (label.includes("super-compact")) return 3;
  return 2;
}

/**
 * The Spanish voices among a device's voices, best first: Spain's (the class is in
 * Valencia), then any other Spanish. Within each, online voices lead while the
 * device is online: Chrome's Google español sounds far better than a computer's
 * own voices (decided 2026-12-11). Offline they cannot speak, so they go last.
 * Then the better-sounding version of a voice. Apple's character voices go last
 * of all.
 */
export function spanishVoices<V extends VoiceLike>(
  voices: readonly V[],
  { online = true }: { online?: boolean } = {},
): V[] {
  const rank = (voice: V) => [
    NOVELTY.test(voice.name) ? 1 : 0,
    !online && !voice.localService ? 1 : 0,
    languageTag(voice) === "es-es" ? 0 : 1,
    voice.localService ? 1 : 0,
    quality(voice),
  ];
  const compare = (a: number[], b: number[]) =>
    a.reduce((order, value, index) => order || value - b[index]!, 0);
  return voices
    .filter((voice) => /^es(-|$)/.test(languageTag(voice)))
    .map((voice, index) => ({ voice, index }))
    .sort((a, b) => compare(rank(a.voice), rank(b.voice)) || a.index - b.index)
    .map(({ voice }) => voice);
}

/** Whether a voice speaks Spain's Spanish. */
export function isSpainVoice(voice: VoiceLike): boolean {
  return languageTag(voice) === "es-es";
}

/**
 * Say a Spanish sentence, cutting off anything still being said. Without a
 * voice, the browser picks one for Spain's Spanish. `rate` is speechSynthesis's:
 * 1 is the voice's normal pace. `onStart` runs when the speech begins; `onEnd`
 * when it finishes or is cut off, with the browser's error code if it failed.
 */
export function speak(
  text: string,
  {
    voice,
    rate = 1,
    onStart,
    onEnd,
  }: {
    voice?: SpeechSynthesisVoice;
    rate?: number;
    onStart?: () => void;
    onEnd?: (error?: string) => void;
  },
): void {
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  // Android names some languages es_ES; the utterance wants a tag.
  utterance.lang = voice ? voice.lang.replace("_", "-") : "es-ES";
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  if (onStart) utterance.onstart = onStart;
  if (onEnd) {
    utterance.onend = () => {
      onEnd();
    };
    utterance.onerror = (event) => {
      onEnd(event.error);
    };
  }
  synth.speak(utterance);
}

/**
 * The device's Spanish voices, best first, for the connection it has now. Empty
 * until the browser has listed its voices, which on Chrome takes a moment.
 */
export function bestSpanishVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  return spanishVoices(window.speechSynthesis.getVoices(), { online: navigator.onLine });
}

/**
 * The voice Dictation speaks in: the one chosen in Settings while this device
 * still has it, and otherwise the best there is (Automatic). A chosen voice can
 * go away with another browser or an OS update; Automatic then takes over
 * without a word, and the choice comes back if the voice does.
 */
export function dictationVoice(): { voice?: SpeechSynthesisVoice; automatic: boolean } {
  const voices = bestSpanishVoices();
  const chosen = readDictationVoice();
  const found = chosen ? voices.find((voice) => voice.voiceURI === chosen) : undefined;
  return found ? { voice: found, automatic: false } : { voice: voices[0], automatic: true };
}

/** The voice Dictation uses now, for its row in Settings: "Automatic · Google español". */
export function dictationVoiceLabel(): string {
  const { voice, automatic } = dictationVoice();
  if (!voice) return "No Spanish voice";
  return automatic ? `Automatic · ${voice.name}` : voice.name;
}

/**
 * Run `onChange` now, and again whenever the voices on offer may have changed:
 * the browser listing them (late on Chrome and Android), or the connection
 * coming or going, which moves online voices up or down. Now, because the
 * voices can arrive between a screen's first render and its effect, and that
 * voiceschanged is gone by the time anything listens. Returns the unsubscribe,
 * for an effect's cleanup.
 */
export function watchVoices(onChange: () => void): () => void {
  if (!speechSupported()) return () => undefined;
  const synth = window.speechSynthesis;
  synth.addEventListener("voiceschanged", onChange);
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  onChange();
  return () => {
    synth.removeEventListener("voiceschanged", onChange);
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Whether Dictation can work here: speech, and a Spanish voice to do it.
 * Undefined while the browser has not yet listed any voices at all, so a
 * screen does not grey Dictation out in the moment before they arrive.
 */
export function canSpeakSpanish(): boolean | undefined {
  if (!speechSupported()) return false;
  if (window.speechSynthesis.getVoices().length === 0) return undefined;
  return bestSpanishVoices().length > 0;
}

/**
 * Say a Spanish sentence in Dictation's voice (see `dictationVoice`). An online
 * voice can fail mid-sentence on a poor connection; the sentence then starts
 * again in the best voice on the device, so nothing goes quiet.
 */
export function speakSpanish(
  text: string,
  {
    rate = 1,
    onStart,
    onEnd,
  }: { rate?: number; onStart?: () => void; onEnd?: (error?: string) => void } = {},
): void {
  const voices = bestSpanishVoices();
  const { voice } = dictationVoice();
  // A sentence started again in another voice is still one play.
  let started = false;
  const once = () => {
    if (started) return;
    started = true;
    onStart?.();
  };
  speak(text, {
    voice,
    rate,
    onStart: once,
    onEnd: (error) => {
      // Cut off by the next play, or by leaving the screen: nothing failed.
      const stopped = error === "interrupted" || error === "canceled";
      const fallback = voices.find((candidate) => candidate.localService);
      if (error && !stopped && voice && !voice.localService && fallback) {
        speak(text, { voice: fallback, rate, onStart: once, onEnd });
        return;
      }
      onEnd?.(error);
    },
  });
}

/** Stop speaking. */
export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
