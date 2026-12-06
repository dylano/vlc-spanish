import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Button from "../app/Button.tsx";
import { leaveOnEscape } from "../app/shortcuts.ts";
import { useStore } from "../app/store-context.ts";
import { cardForms } from "../lib/forms.ts";
import { buildSearchIndex, search } from "../lib/search.ts";
import type { Entry, VerbEntry } from "../lib/schema.ts";
import ConjugationDialog from "./ConjugationDialog.tsx";
import type { CustomPracticeState } from "./CustomPracticeScreen.tsx";
import styles from "./DictionaryScreen.module.css";

/** The category common enough to sit in the filter row as a one-tap shortcut. */
const QUICK_TAG = "verbs";

function Chevron({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 4l6 6-6 6" />
    </svg>
  );
}

/** One English gloss after another with a quiet slash between: nephew / niece. */
function Paired({ parts }: { parts: string[] }) {
  return parts.map((part, index) => (
    <Fragment key={part}>
      {index > 0 ? <span className={styles.slash}> / </span> : null}
      {part}
    </Fragment>
  ));
}

/**
 * The headword with its other gender in shorthand (el abuelo/a, este/a/os/as),
 * the grammar label (with a plural worth knowing), and the English with the
 * other gender's or the plural's beside it.
 */
function EntryHead({ entry }: { entry: Entry }) {
  const forms = cardForms(entry);
  return (
    <>
      <div className={styles.head}>
        <span className={styles.es}>
          {forms.spanish.map((run, index) =>
            run.quiet ? (
              <span key={index} className={styles.slash}>
                {run.text}
              </span>
            ) : (
              <Fragment key={index}>{run.text}</Fragment>
            ),
          )}
        </span>
        <span className={styles.grammar}>{forms.grammar.join(" · ")}</span>
      </div>
      <p className={styles.en}>
        <Paired parts={forms.english} />
        {forms.englishPlural ? (
          <>
            <span className={styles.slash}> / </span>
            <span className={styles.plural}>pl.</span> {forms.englishPlural}
          </>
        ) : null}
      </p>
    </>
  );
}

export default function DictionaryScreen() {
  const { entries } = useStore();
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string>();
  // The categories fold away: all of them wrapped into seven rows and pushed the
  // results down behind the phone keyboard.
  const [choosing, setChoosing] = useState(false);
  const [conjugating, setConjugating] = useState<VerbEntry>();
  // Clearing puts the cursor back in the field, ready for the next search.
  const searchRef = useRef<HTMLInputElement>(null);

  const tags = useMemo(
    () => [...new Set(entries.flatMap((entry) => entry.tags))].sort(),
    [entries],
  );

  // "/" jumps to the search, as on many sites, unless something is being typed
  // or the conjugation dialog is open.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : undefined;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    }
    globalThis.addEventListener("keydown", onKey);
    return () => {
      globalThis.removeEventListener("keydown", onKey);
    };
  }, []);

  const index = useMemo(() => buildSearchIndex(entries), [entries]);
  const filtered = useMemo(
    () => search(index, query).filter((entry) => (tag ? entry.tags.includes(tag) : true)),
    [index, query, tag],
  );

  return (
    <section className={styles.screen}>
      <label htmlFor="search" className="visually-hidden">
        Search words
      </label>
      <div className={styles.searchRow}>
        <svg className={styles.searchIcon} viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" />
          <path d="M13 13l4 4" />
        </svg>
        <input
          id="search"
          ref={searchRef}
          className={styles.search}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          placeholder="Search Spanish or English"
          autoComplete="off"
          onKeyDown={leaveOnEscape}
        />
        {query ? (
          <Button
            className={styles.clear}
            aria-label="Clear the search"
            onClick={() => {
              setQuery("");
              searchRef.current?.focus();
            }}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </Button>
        ) : null}
      </div>

      {/* Unfiltered, the row offers both: everything, or the one category common
          enough to deserve a tap. Choosing either lands in the same filtered row. */}
      <div className={`${styles.filter} ${tag ? styles.filterOn : ""}`}>
        <Button
          className={styles.filterOpen}
          shortcut="f"
          // No keycap: alone in the quiet filter row it stood out (F still works).
          keycap={false}
          aria-expanded={choosing}
          aria-controls="categories"
          onClick={() => {
            setChoosing((open) => !open);
          }}
        >
          <svg className={styles.filterIcon} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 5h14M6 10h8M8.5 15h3" />
          </svg>
          <span className={styles.filterLabel}>
            {tag ? tag.replace(/-/g, " ") : "All categories"}
          </span>
        </Button>
        {tag ? (
          <Button
            className={styles.filterClear}
            aria-label={`Remove the ${tag.replace(/-/g, " ")} filter`}
            onClick={() => {
              setTag(undefined);
            }}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </Button>
        ) : tags.includes(QUICK_TAG) ? (
          <>
            <span className={styles.filterDivider} aria-hidden="true" />
            <button
              type="button"
              className={styles.quick}
              onClick={() => {
                setTag(QUICK_TAG);
                setChoosing(false);
              }}
            >
              Verbs only
            </button>
          </>
        ) : null}
      </div>

      {choosing ? (
        <div id="categories" className={styles.tags}>
          {tags.map((candidate) => (
            <button
              key={candidate}
              type="button"
              aria-pressed={tag === candidate}
              className={`${styles.tag} ${tag === candidate ? styles.tagActive : ""}`}
              onClick={() => {
                // Choosing folds the grid away again so the list is in view.
                setTag(tag === candidate ? undefined : candidate);
                setChoosing(false);
              }}
            >
              {candidate.replace(/-/g, " ")}
            </button>
          ))}
        </div>
      ) : null}

      {/* With a category chosen, practice it: Custom practice opens set to that
          category, ready to start, as Problem words' Practice these does. */}
      <div className={styles.toolbar}>
        <p className={styles.count}>
          {filtered.length} {filtered.length === 1 ? "word" : "words"}
        </p>
        {tag ? (
          <Button
            variant="pill"
            shortcut="p"
            to="/custom"
            state={{ tags: [tag] } satisfies CustomPracticeState}
          >
            Practice these
          </Button>
        ) : null}
      </div>

      <ul className={styles.list}>
        {filtered.map((entry) => (
          <li key={entry.id} className={styles.entry}>
            <EntryHead entry={entry} />
            {entry.notes ? <p className={styles.note}>{entry.notes}</p> : null}
            {entry.pos === "verb" ? (
              <Button
                className={styles.conjugate}
                casing="mixed"
                aria-haspopup="dialog"
                onClick={() => {
                  setConjugating(entry);
                }}
              >
                Conjugate
                <Chevron className={styles.conjugateChevron} />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      {conjugating ? (
        <ConjugationDialog
          entry={conjugating}
          dictionary={entries}
          onClose={() => {
            setConjugating(undefined);
          }}
        />
      ) : null}
    </section>
  );
}
