import { useEffect, useState, type FormEvent } from "react";
import Button from "../app/Button.tsx";
import { leaveOnEscape } from "../app/shortcuts.ts";
import { OPTIONAL_TENSES, SESSION_SIZES, type Theme } from "../app/local.ts";
import { releaseNotes } from "../app/releaseNote.ts";
import { canSpeakSpanish, dictationVoiceLabel, watchVoices } from "../app/speech.ts";
import { useStore } from "../app/store-context.ts";
import { REPO } from "../lib/commits.ts";
import { today } from "../lib/dates.ts";
import { noteDate, noteHistory } from "../lib/releaseNote.ts";
import styles from "./SettingsScreen.module.css";

/** The tenses a class reaches later, each opted into here (board S3), with what it looks like. */
const OPTIONAL_TENSE_ROWS: {
  id: (typeof OPTIONAL_TENSES)[number];
  name: string;
  example: string;
}[] = [
  { id: "perfecto", name: "Pretérito perfecto", example: "he comido · has visto · lo hemos hecho" },
  { id: "futuro", name: "Futuro simple", example: "comeré · verás · lo haremos" },
];

/**
 * Settings, in the order of board S3: name, What's new, Appearance, Session
 * length, Verb Tenses, Dictation voice (board V2 on the Dictation mockups),
 * then which build this is and where progress lives.
 */
export default function SettingsScreen() {
  const { name, setName, theme, setTheme, sessionSize, setSessionSize, tenses, setTenses } =
    useStore();
  const [draft, setDraft] = useState(name ?? "");

  // Dictation's voice: a row only where the device has a Spanish voice, naming
  // the one in use. The browser may list its voices after the screen opens.
  const [voice, setVoice] = useState(() => (canSpeakSpanish() ? dictationVoiceLabel() : undefined));
  useEffect(
    () =>
      watchVoices(() => {
        setVoice(canSpeakSpanish() ? dictationVoiceLabel() : undefined);
      }),
    [],
  );

  const changed = draft.trim() !== "" && draft.trim() !== name;
  const latest = noteHistory(releaseNotes, today())[0];

  function save(event: FormEvent) {
    event.preventDefault();
    if (changed) setName(draft);
  }

  return (
    <section className={styles.screen}>
      <h1 className={styles.title}>Settings</h1>

      <div className={styles.section}>
        <p className={styles.label}>Your name</p>
        <form className={styles.nameRow} onSubmit={save}>
          <label htmlFor="settings-name" className="visually-hidden">
            Your name
          </label>
          <input
            id="settings-name"
            className={styles.nameInput}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            autoComplete="given-name"
            onKeyDown={leaveOnEscape}
          />
          {changed ? (
            <Button type="submit" shortcut="Enter" className={styles.save} casing="mixed">
              Save
            </Button>
          ) : null}
        </form>
      </div>

      {/* Every release note, for learners (board A1), near the top where it is seen;
          the version line below is the same history as commits. */}
      {latest ? (
        <Button to="/whats-new" className={styles.whatsNew}>
          <span>
            What’s new
            <span className={styles.whatsNewLatest}>
              Latest: {latest.title} · {noteDate(latest.date)}
            </span>
          </span>
          <svg className={styles.chevron} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </Button>
      ) : null}

      <div className={styles.section}>
        <p className={styles.label} id="appearance">
          Appearance
        </p>
        {/* No "System" option: until one is chosen the app follows the device, and
            this shows whichever that currently is. */}
        <div role="radiogroup" aria-labelledby="appearance" className={styles.choices}>
          {(["light", "dark"] as Theme[]).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === theme}
              className={`${styles.choice} ${option === theme ? styles.chosen : ""}`}
              onClick={() => {
                setTheme(option);
              }}
            >
              {option === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <p className={styles.label} id="session-length">
          Session length
        </p>
        <div role="radiogroup" aria-labelledby="session-length" className={styles.choices}>
          {SESSION_SIZES.map((size) => (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={size === sessionSize}
              className={`${styles.choice} ${size === sessionSize ? styles.chosen : ""}`}
              onClick={() => {
                setSessionSize(size);
              }}
            >
              {size}
            </button>
          ))}
        </div>
        <p className={styles.note}>
          Words in each session, for General practice and Custom practice.
        </p>
      </div>

      {/* What the class has covered (board S3). The present is every learner's, so
          its box is ticked for good; a later tense is opted into here. */}
      <div className={styles.section}>
        <p className={styles.label}>Verb Tenses</p>
        <div className={styles.list}>
          <label className={styles.tense}>
            <span className={styles.tenseText}>
              <span className={styles.tenseName} lang="es">
                Presente
              </span>
              <span className={styles.tenseExample} lang="es">
                como · ves · lo hacemos
              </span>
            </span>
            <input type="checkbox" className={styles.tenseBox} checked disabled />
          </label>
          {OPTIONAL_TENSE_ROWS.map(({ id, name: tenseName, example }) => {
            const ticked = tenses.includes(id);
            return (
              <label key={id} className={styles.tense}>
                <span className={styles.tenseText}>
                  <span className={styles.tenseName} lang="es">
                    {tenseName}
                  </span>
                  <span className={styles.tenseExample} lang="es">
                    {example}
                  </span>
                </span>
                <input
                  id={`settings-${id}`}
                  type="checkbox"
                  className={styles.tenseBox}
                  checked={ticked}
                  onChange={() => {
                    setTenses(
                      OPTIONAL_TENSES.filter((one) =>
                        one === id ? !ticked : tenses.includes(one),
                      ),
                    );
                  }}
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* One row, opening its own screen, to keep Settings itself short (board V2). */}
      {voice ? (
        <Button to="/dictation-voice" className={`${styles.whatsNew} ${styles.voiceRow}`}>
          <span>
            Dictation voice
            <span className={styles.whatsNewLatest}>{voice}</span>
          </span>
          <svg className={styles.chevron} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </Button>
      ) : null}

      <div className={styles.spacer} />
      {/* Which deployment this is, for telling builds apart; the screen behind it
          names the commits, read from GitHub. */}
      <div className={styles.footer}>
        <Button to="/version" className={styles.version}>
          Version {__COMMIT__}
        </Button>
        {/* The whole repository, for anyone chasing the details behind a version. */}
        <Button
          href={`https://github.com/${REPO}`}
          className={styles.repo}
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg className={styles.repoMark} viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
          </svg>
          vlc-spanish@github
          <svg className={styles.repoArrow} viewBox="0 0 12 12" aria-hidden="true">
            <path d="M4 2.5h5.5V8M9.5 2.5L3 9" />
          </svg>
          <span className="visually-hidden"> (opens in a new tab)</span>
        </Button>
      </div>
      <p className={`${styles.note} ${styles.bottomNote}`}>
        Progress is kept on this device, in this browser. Installing the app to your home screen
        helps the browser keep it.
      </p>
    </section>
  );
}
