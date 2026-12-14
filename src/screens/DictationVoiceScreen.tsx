import { useEffect, useState } from "react";
import Button from "../app/Button.tsx";
import { readDictationVoice, writeDictationVoice } from "../app/local.ts";
import {
  bestSpanishVoices,
  isNoveltyVoice,
  isSpainVoice,
  speak,
  stopSpeaking,
  watchVoices,
} from "../app/speech.ts";
import styles from "./DictationVoiceScreen.module.css";

/** What ▶ reads: from the patterns, with Spain's th twice and a vosotros ending. */
const VOICE_SAMPLE = "Hacéis la compra a las cinco y media.";

/** The row for Automatic, which sets no voice of its own. */
const AUTOMATIC = "";

/**
 * Which voice Dictation speaks in (board V2b on the Dictation mockups), opened
 * from its row in Settings. Automatic, the best voice there is, is the
 * default; the device's Spanish voices follow, Spain's first and the rest
 * folded away. A row chooses; its ▶ only plays a sample, so every voice can
 * be heard before choosing. The choice is kept on this device.
 */
export default function DictationVoiceScreen() {
  const [voices, setVoices] = useState(bestSpanishVoices);
  const [chosen, setChosen] = useState(readDictationVoice);
  const [playing, setPlaying] = useState<string>();

  useEffect(() => {
    const unwatch = watchVoices(() => {
      setVoices(bestSpanishVoices());
    });
    return () => {
      unwatch();
      stopSpeaking();
    };
  }, []);

  // A choice whose voice has gone reads as Automatic, as Dictation treats it.
  const selected = voices.some((voice) => voice.voiceURI === chosen) ? chosen! : AUTOMATIC;
  const automatic = voices[0];
  const listed = voices.filter((voice) => isSpainVoice(voice) && !isNoveltyVoice(voice));
  const others = voices.filter((voice) => !listed.includes(voice));

  function choose(voiceURI: string) {
    setChosen(voiceURI || undefined);
    writeDictationVoice(voiceURI || undefined);
  }

  function sample(id: string, voice: SpeechSynthesisVoice | undefined) {
    setPlaying(id);
    speak(VOICE_SAMPLE, {
      voice,
      onEnd: () => {
        setPlaying((current) => (current === id ? undefined : current));
      },
    });
  }

  const row = (
    id: string,
    name: string,
    detail: string,
    voice: SpeechSynthesisVoice | undefined,
  ) => (
    <li key={id || "automatic"} className={styles.row}>
      <label className={styles.choice}>
        <input
          type="radio"
          name="dictation-voice"
          className={styles.radio}
          checked={selected === id}
          onChange={() => {
            choose(id);
          }}
        />
        <span className={styles.text}>
          <span className={styles.name}>{name}</span>
          <span className={styles.detail}>{detail}</span>
        </span>
      </label>
      <button
        type="button"
        className={`${styles.sample} ${playing === id ? styles.samplePlaying : ""}`}
        aria-label={`Hear ${name}`}
        onClick={() => {
          sample(id, voice);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 5.5v13l10.5-6.5z" />
        </svg>
      </button>
    </li>
  );

  const voiceRow = (voice: SpeechSynthesisVoice) =>
    row(voice.voiceURI, voice.name, describe(voice), voice);

  return (
    <section className={styles.screen}>
      <Button variant="back" to="/settings" shortcut="Escape">
        Settings
      </Button>
      <h1 className={styles.title}>Dictation voice</h1>

      {voices.length === 0 ? (
        <p className={styles.note}>
          This device has no Spanish voice yet, so Dictation can’t speak. Phones and computers can
          add one in their text-to-speech settings.
        </p>
      ) : (
        <>
          <ul className={styles.list}>
            {row(
              AUTOMATIC,
              "Automatic",
              `Best available, now ${automatic?.name ?? "none"}`,
              automatic,
            )}
            {listed.map(voiceRow)}
          </ul>
          {others.length > 0 ? (
            <details
              className={styles.others}
              open={others.some((voice) => voice.voiceURI === selected)}
            >
              <summary>Other Spanish voices ({others.length})</summary>
              <ul className={styles.list}>{others.map(voiceRow)}</ul>
            </details>
          ) : null}
          <p className={styles.note}>
            ▶ reads <em lang="es">{VOICE_SAMPLE.replace(/\.$/, "")}</em>. Voices come from this
            device; you can add more in its speech settings.
          </p>
        </>
      )}
    </section>
  );
}

/** Where a voice is from and whether it needs the internet: "Spain · on this device". */
function describe(voice: SpeechSynthesisVoice): string {
  return `${regionOf(voice)} · ${voice.localService ? "on this device" : "needs the internet"}`;
}

/** Spain, Mexico, United States…; plain "Spanish" for a voice that names no region. */
function regionOf(voice: SpeechSynthesisVoice): string {
  if (isSpainVoice(voice)) return "Spain";
  const code = voice.lang.replace("_", "-").split("-")[1];
  if (!code) return "Spanish";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
