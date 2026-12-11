import { useEffect, useState } from "react";
import Button from "../app/Button.tsx";
import {
  isNoveltyVoice,
  isSpainVoice,
  spanishVoices,
  speak,
  speechSupported,
  stopSpeaking,
} from "../app/speech.ts";
import styles from "./VoiceTestScreen.module.css";

/**
 * A hidden screen (/voice-test, linked from nowhere) for hearing how this
 * device reads Spanish before Dictation is built on it: which voices it has, and
 * a few sentences from the app's own patterns at three speeds.
 */

/** Sentences the patterns make, each picked for something hard to hear. */
const SENTENCES: { es: string; en: string; listen: string }[] = [
  {
    es: "Hacéis la compra a las cinco y media.",
    en: "You (plural) do the shopping at half past five.",
    listen: "Spain’s th in hacéis and cinco, and the vosotros ending",
  },
  {
    es: "Mis hermanos son perezosos.",
    en: "My siblings are lazy.",
    listen: "z as th, and every final s",
  },
  {
    es: "Os acostáis a las doce.",
    en: "You (plural) go to bed at twelve.",
    listen: "os at the start, the stress on -áis",
  },
  {
    es: "Mi prima es aburrida.",
    en: "My cousin is boring.",
    listen: "the rolled rr against the single r of prima",
  },
  {
    es: "Hay una hoja de papel en la escuela.",
    en: "There is a sheet of paper in the school.",
    listen: "the silent h, the jota in hoja",
  },
  {
    es: "Ya hemos cenado.",
    en: "We have already had dinner.",
    listen: "ya hemos running together",
  },
  {
    es: "Mi cuñada no ha vuelto.",
    en: "My sister-in-law hasn’t returned.",
    listen: "the ñ, and ha, which sounds like a",
  },
  {
    es: "Este fin de semana viajaréis a Zaragoza.",
    en: "You (plural) will travel to Zaragoza this weekend.",
    listen: "the futuro’s stress on the ending, Zaragoza’s th",
  },
  {
    es: "¿Qué harán mañana?",
    en: "What will they do tomorrow?",
    listen: "a question: how the voice ends it",
  },
  {
    es: "¿Me pones una cerveza, por favor?",
    en: "Can I have a beer, please?",
    listen: "a yes/no question: does it rise at the end?",
  },
  {
    es: "A mis suegros les gustan los calamares.",
    en: "My in-laws like squid.",
    listen: "a longer sentence at speed",
  },
];

/** The speeds to compare, for what Dictation’s Slower should be. */
const RATES = [
  { rate: 1, label: "Normal" },
  { rate: 0.8, label: "0.8×" },
  { rate: 0.6, label: "0.6×" },
];

/** The voice choice that sets no voice at all, leaving it to the browser. */
const BROWSER_CHOOSES = "";

export default function VoiceTestScreen() {
  const supported = speechSupported();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceId, setVoiceId] = useState<string>();
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState<string>();
  const [own, setOwn] = useState("");

  // Voices arrive late on Chrome and Android: none at first, then a
  // voiceschanged event once the speech engine has listed them.
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const read = () => {
      setVoices(spanishVoices(synth.getVoices(), { online: navigator.onLine }));
    };
    read();
    synth.addEventListener("voiceschanged", read);
    // Online voices lead or trail with the connection.
    window.addEventListener("online", read);
    window.addEventListener("offline", read);
    return () => {
      synth.removeEventListener("voiceschanged", read);
      window.removeEventListener("online", read);
      window.removeEventListener("offline", read);
      stopSpeaking();
    };
  }, [supported]);

  const browserChooses = voiceId === BROWSER_CHOOSES;
  const voice = browserChooses
    ? undefined
    : (voices.find((candidate) => candidate.voiceURI === voiceId) ?? voices[0]);

  // What each play asked for and what came of it, newest first, for working out
  // why a voice sounds wrong.
  const [log, setLog] = useState<string[]>([]);
  const note = (line: string) => {
    const time = new Date().toLocaleTimeString([], { minute: "2-digit", second: "2-digit" });
    setLog((current) => [`${time}  ${line}`, ...current].slice(0, 8));
  };

  function play(text: string) {
    if (!text.trim()) return;
    setPlaying(text);
    const asked = voice
      ? `${voice.name} [${voice.voiceURI}] ${voice.lang}`
      : "browser’s choice, es-ES";
    note(`asked: ${asked}, rate ${rate}`);
    speak(text, {
      voice,
      rate,
      onStart: () => {
        note("started");
      },
      onEnd: (error) => {
        note(error ? `error: ${error}` : "ended");
        setPlaying((current) => (current === text ? undefined : current));
      },
    });
  }

  // Folded away: a Mac lists sixteen of them, burying the sentences.
  const characters = voices.filter(isNoveltyVoice);

  const voiceList = (list: SpeechSynthesisVoice[]) => (
    <ul className={styles.voices}>
      {list.map((candidate) => (
        <li key={candidate.voiceURI}>
          <label className={styles.voice}>
            <input
              type="radio"
              name="voice"
              checked={candidate === voice}
              onChange={() => {
                setVoiceId(candidate.voiceURI);
              }}
            />
            <span className={styles.voiceText}>
              <span className={styles.voiceName}>{candidate.name}</span>
              <span className={styles.voiceMeta}>
                {candidate.lang}
                {qualityLabel(candidate)}
                {isSpainVoice(candidate) ? " · Spain" : ""}
                {candidate.localService ? " · on this phone" : " · needs the internet"}
              </span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <section className={styles.screen}>
      <Button variant="back" to="/" shortcut="Escape">
        Home
      </Button>
      <h1 className={styles.title}>Voice Test</h1>
      <p className={styles.lede}>
        How this phone reads Spanish, for Dictation. Nothing here is saved. No sound? Check the
        volume, and on an iPhone the silent switch.
      </p>

      {!supported ? (
        <p className={styles.warning}>This browser can’t read text aloud.</p>
      ) : (
        <>
          <h2 className={styles.heading}>Voices</h2>
          {voices.length === 0 ? (
            <p className={styles.warning}>
              No Spanish voice found yet. They can take a moment to appear; if none do, add one in
              the phone’s text-to-speech settings.
            </p>
          ) : (
            <>
              {voiceList(voices.filter((candidate) => !isNoveltyVoice(candidate)))}
              <label className={`${styles.voice} ${styles.browserChoice}`}>
                <input
                  type="radio"
                  name="voice"
                  checked={browserChooses}
                  onChange={() => {
                    setVoiceId(BROWSER_CHOOSES);
                  }}
                />
                <span className={styles.voiceText}>
                  <span className={styles.voiceName}>Let the browser choose</span>
                  <span className={styles.voiceMeta}>no voice set, only the language: es-ES</span>
                </span>
              </label>
              {characters.length > 0 ? (
                <details className={styles.characters}>
                  <summary>Apple’s character voices ({characters.length})</summary>
                  {voiceList(characters)}
                </details>
              ) : null}
            </>
          )}

          <h2 className={styles.heading}>Speed</h2>
          <div className={styles.choices} role="radiogroup" aria-label="Speed">
            {RATES.map((option) => (
              <button
                key={option.rate}
                type="button"
                role="radio"
                aria-checked={rate === option.rate}
                className={`${styles.choice} ${rate === option.rate ? styles.chosen : ""}`}
                onClick={() => {
                  setRate(option.rate);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>

          <h2 className={styles.heading}>Sentences</h2>
          <ul className={styles.sentences}>
            {SENTENCES.map((sentence) => (
              <li key={sentence.es}>
                <button
                  type="button"
                  className={styles.sentence}
                  onClick={() => {
                    play(sentence.es);
                  }}
                >
                  <span className={styles.play} aria-hidden="true">
                    {playing === sentence.es ? <StopIcon /> : <PlayIcon />}
                  </span>
                  <span className={styles.sentenceText}>
                    <span className={styles.es} lang="es">
                      {sentence.es}
                    </span>
                    <span className={styles.en}>{sentence.en}</span>
                    <span className={styles.listen}>Listen for {sentence.listen}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <h2 className={styles.heading}>Your own</h2>
          <form
            className={styles.own}
            onSubmit={(event) => {
              event.preventDefault();
              play(own);
            }}
          >
            <label htmlFor="own-sentence" className="visually-hidden">
              A sentence to hear
            </label>
            <input
              id="own-sentence"
              className={styles.ownInput}
              lang="es"
              value={own}
              placeholder="Escribe una frase"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              onChange={(event) => {
                setOwn(event.target.value);
              }}
            />
            <Button variant="secondary" type="submit" disabled={!own.trim()}>
              Play
            </Button>
          </form>

          <h2 className={styles.heading}>Diagnostics</h2>
          <pre className={styles.log}>
            {[
              navigator.userAgent,
              `${window.speechSynthesis.getVoices().length} voices, ${voices.length} Spanish`,
              "",
              ...(log.length > 0 ? log : ["Play a sentence to see what happens."]),
            ].join("\n")}
          </pre>
        </>
      )}
    </section>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M8 5.5v13l10.5-6.5z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
    </svg>
  );
}

/** The quality an Apple voice's id carries, for telling two Mónicas apart. */
function qualityLabel(voice: SpeechSynthesisVoice): string {
  const found = /(super-compact|compact|enhanced|premium)/.exec(voice.voiceURI.toLowerCase());
  return found ? ` · ${found[1]}` : "";
}
