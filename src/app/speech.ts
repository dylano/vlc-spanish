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
  default?: boolean;
}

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
 * The Spanish voices among a device's voices, best first: Spain's (the class is in
 * Valencia), then any other Spanish; within each, ones on the device before ones
 * that need the network, which can fail on a train. Apple's character voices go
 * last of all.
 */
export function spanishVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  const rank = (voice: V) =>
    (NOVELTY.test(voice.name) ? 4 : 0) +
    (languageTag(voice) === "es-es" ? 0 : 2) +
    (voice.localService ? 0 : 1);
  return voices
    .filter((voice) => /^es(-|$)/.test(languageTag(voice)))
    .map((voice, index) => ({ voice, index }))
    .sort((a, b) => rank(a.voice) - rank(b.voice) || a.index - b.index)
    .map(({ voice }) => voice);
}

/** Whether a voice speaks Spain's Spanish. */
export function isSpainVoice(voice: VoiceLike): boolean {
  return languageTag(voice) === "es-es";
}

/**
 * Say a Spanish sentence, cutting off anything still being said. `rate` is
 * speechSynthesis's: 1 is the voice's normal pace. `onEnd` runs when it finishes
 * or is cut off.
 */
export function speak(
  text: string,
  { voice, rate = 1, onEnd }: { voice?: SpeechSynthesisVoice; rate?: number; onEnd?: () => void },
): void {
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang ?? "es-ES";
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  synth.speak(utterance);
}

/** Stop speaking. */
export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
