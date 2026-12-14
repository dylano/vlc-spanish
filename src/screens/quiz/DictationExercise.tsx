import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import Button from "../../app/Button.tsx";
import SessionShell from "../../app/SessionShell.tsx";
import { SLOWER_RATE, speakSpanish, stopSpeaking } from "../../app/speech.ts";
import { checkDictation, type DictationPiece } from "../../lib/sentences/dictation.ts";
import styles from "../QuizScreen.module.css";
import { VERDICT, type ExerciseProps } from "./shared.ts";

/**
 * Hear a Spanish sentence and write it down (boards L1 and R2 on the Dictation
 * mockups). It plays once on arrival and again whenever asked, at normal speed
 * or Slower, as often as wanted. After Submit, what was typed and what was said
 * sit one above the other, as in Translate a sentence, with each difference
 * picked out. There is exactly one right answer, so there is a verdict; but like
 * a translation nothing is scheduled (decided 2026-12-11).
 *
 * Mounted fresh for each card (the parent keys it).
 */
export default function DictationExercise({ card, position, label, onDone }: ExerciseProps) {
  const sentence = card.translation!.sentence;
  const [answer, setAnswer] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [plays, setPlays] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const check = useMemo(() => checkDictation(answer, sentence.es), [answer, sentence.es]);
  const compareRef = useRef<HTMLDivElement>(null);

  // Played once on arrival. Safari will not speak before the page has been
  // touched, so the first sentence of a session may wait for a tap on Play.
  useEffect(() => {
    say(sentence.es, 1, setSpeaking, setPlays);
    return () => {
      stopSpeaking();
    };
  }, [sentence.es]);

  useEffect(() => {
    if (submitted) compareRef.current?.scrollIntoView({ block: "nearest" });
  }, [submitted]);

  function play(rate: number) {
    say(sentence.es, rate, setSpeaking, setPlays);
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!submitted) {
      setSubmitted(true);
      return;
    }
    onDone([
      {
        card,
        outcome: {
          grade: { result: check.result, expected: sentence.es },
          given: answer,
          strength: "recall",
          ungraded: true,
          perfect: check.result === "correct",
        },
      },
    ]);
  }

  const slower = (
    <button
      type="button"
      className={styles.listenPill}
      onMouseDown={keepKeyboard}
      onClick={() => {
        play(SLOWER_RATE);
      }}
    >
      <svg className={styles.listenPillIcon} viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3 14h14M5 14a5 5 0 0 1 10 0M10 9v2.5" />
      </svg>
      Slower
    </button>
  );

  return (
    <SessionShell
      position={position}
      label={label}
      footer={
        <Button
          variant="primary"
          shortcut="Enter"
          type="submit"
          form="dictation-form"
          onMouseDown={(event) => {
            // Keep the keyboard up while the sentence is still being written.
            if (!submitted) event.preventDefault();
          }}
        >
          {submitted ? "Next" : "Submit"}
        </Button>
      }
    >
      <form id="dictation-form" className={styles.question} onSubmit={submit}>
        <p className={styles.instruction}>Write what you hear</p>

        {submitted ? (
          <div className={styles.listenAgain}>
            <button
              type="button"
              className={styles.listenPill}
              onClick={() => {
                play(1);
              }}
            >
              <svg className={styles.listenPillIcon} viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 10a6 6 0 1 0 2-4.5M4 3v3.5h3.5" />
              </svg>
              Play again
            </button>
            {slower}
          </div>
        ) : (
          <div className={styles.listen}>
            <button
              type="button"
              className={`${styles.playButton} ${speaking ? styles.playButtonOn : ""}`}
              aria-label="Play the sentence"
              onMouseDown={keepKeyboard}
              onClick={() => {
                play(1);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.5v13l10.5-6.5z" />
              </svg>
            </button>
            <div className={styles.listenSide}>
              <span className={styles.listenState} role="status">
                {speaking
                  ? "Speaking…"
                  : plays === 0
                    ? "Tap to listen"
                    : plays === 1
                      ? "Played once"
                      : `Played ${plays} times`}
              </span>
              {slower}
            </div>
          </div>
        )}

        {submitted ? (
          <div ref={compareRef} className={styles.compare} role="status">
            <div className={styles.divider} />
            <p
              className={`${styles.verdict} ${VERDICT_STYLE[check.result]} ${styles.dictationVerdict}`}
            >
              {VERDICT[check.result]}
            </p>
            {/* Right first time leaves nothing to compare: the sentence once is enough. */}
            {check.result === "correct" ? null : (
              <>
                <p className={styles.compareLabel}>You wrote</p>
                <p className={styles.compareYours} lang="es">
                  {check.given.length > 0 ? <Marked pieces={check.given} /> : "—"}
                </p>
                <p className={styles.compareLabel}>What was said</p>
              </>
            )}
            <p className={styles.compareModel} lang="es">
              <Marked pieces={check.said} />
            </p>
            {check.result === "hard" ? (
              <p className={styles.note}>Every word heard right. Check the accents.</p>
            ) : null}
            <p className={`${styles.compareLabel} ${styles.meaningLabel}`}>It means</p>
            <p className={styles.meaning}>{sentence.en}</p>
          </div>
        ) : (
          <>
            <label htmlFor="dictation" className="visually-hidden">
              What you hear
            </label>
            <textarea
              id="dictation"
              className={`${styles.translation} ${styles.dictationAnswer}`}
              lang="es"
              value={answer}
              rows={3}
              onChange={(event) => {
                setAnswer(event.target.value);
              }}
              onKeyDown={(event) => {
                // One sentence, so Enter submits rather than starting a new line.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  submit();
                }
              }}
              enterKeyHint="done"
              autoComplete="off"
              autoCapitalize="sentences"
              autoCorrect="off"
              spellCheck={false}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- a quiz is a single-purpose screen
              autoFocus
            />
          </>
        )}
      </form>
    </SessionShell>
  );
}

const VERDICT_STYLE = {
  correct: styles.verdictCorrect!,
  hard: styles.verdictHard!,
  wrong: styles.verdictWrong!,
};

/** How each mark looks: a word left out or wrong in red, a missed accent in amber. */
const MARK_STYLE: Record<string, string | undefined> = {
  missed: styles.markMissed,
  wrong: styles.markWrong,
  accent: styles.markAccent,
};

/**
 * A marked sentence. Words in a row with the same mark share one highlight,
 * space included, so a run of missed words reads as one stretch rather than a
 * row of boxes.
 */
function Marked({ pieces }: { pieces: DictationPiece[] }) {
  const runs: DictationPiece[] = [];
  for (const piece of pieces) {
    const space = runs.at(-1);
    const before = runs.at(-2);
    if (
      piece.mark &&
      space &&
      !space.mark &&
      /^ +$/.test(space.text) &&
      before?.mark === piece.mark
    ) {
      runs.pop();
      before.text += space.text + piece.text;
    } else {
      runs.push({ ...piece });
    }
  }
  return (
    <>
      {runs.map((run, index) => {
        const className = run.mark ? MARK_STYLE[run.mark] : undefined;
        return className ? (
          // eslint-disable-next-line react/no-array-index-key -- a fixed sentence, never reordered
          <span key={index} className={className}>
            {run.text}
          </span>
        ) : (
          run.text
        );
      })}
    </>
  );
}

/** Tapping Play while writing must not drop the phone's keyboard. */
function keepKeyboard(event: MouseEvent) {
  event.preventDefault();
}

/** Say the sentence, counting each play as it starts. */
function say(
  text: string,
  rate: number,
  setSpeaking: (speaking: boolean) => void,
  setPlays: (update: (plays: number) => number) => void,
) {
  speakSpanish(text, {
    rate,
    onStart: () => {
      setSpeaking(true);
      setPlays((plays) => plays + 1);
    },
    onEnd: () => {
      setSpeaking(false);
    },
  });
}
