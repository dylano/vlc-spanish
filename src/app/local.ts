import { progressBlobSchema, type ProgressBlob } from "../lib/schema.ts";
import { TENSES, type Tense } from "../lib/sentences/frames.ts";

/*
 * Everything the app remembers lives in this browser's local storage: the
 * learner's name, their progress, four settings (theme, session length, verb
 * tenses, Dictation's voice), the
 * last Custom practice choices, the release note they dismissed and when the app
 * last checked for a newer build. There is no server and no account, so
 * progress belongs to one browser on one device.
 */

/**
 * The id stamped on progress records. The schema predates the app becoming
 * single-user; one fixed id keeps it valid without a migration.
 */
export const LOCAL_USER = "me";

export const NAME_KEY = "vlc-spanish:name";
export const PROGRESS_KEY = "vlc-spanish:progress";
/** Also read by the inline script in index.html, which applies it before first paint. */
export const THEME_KEY = "vlc-spanish:theme";
export const SESSION_SIZE_KEY = "vlc-spanish:session-size";
export const CUSTOM_KEY = "vlc-spanish:custom";
export const TENSES_KEY = "vlc-spanish:tenses";
export const DICTATION_VOICE_KEY = "vlc-spanish:dictation-voice";
export const NOTE_DISMISSED_KEY = "vlc-spanish:note-dismissed";
export const UPDATE_CHECKED_KEY = "vlc-spanish:update-checked";
/** In session storage: set just before reloading onto a newer build, read once after. */
export const JUST_UPDATED_KEY = "vlc-spanish:just-updated";

export type Theme = "light" | "dark";

/** The session lengths Settings offers, in words. */
export const SESSION_SIZES = [10, 15, 20, 30] as const;
export const DEFAULT_SESSION_SIZE = 15;

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

/** localStorage can be missing or throw (private windows, blocked storage); never let that break the app. */
function storage(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

export const EMPTY_PROGRESS: ProgressBlob = { userId: LOCAL_USER, entries: {} };

export function readName(store: Storage | undefined = storage()): string | undefined {
  try {
    const name = store?.getItem(NAME_KEY)?.trim();
    return name ? name : undefined;
  } catch {
    return undefined;
  }
}

export function writeName(name: string, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(NAME_KEY, name.trim());
  } catch {
    // Remembering the name is a convenience; the session still works without it.
  }
}

/** The theme chosen in Settings, or undefined to follow the device. */
export function readTheme(store: Storage | undefined = storage()): Theme | undefined {
  try {
    const theme = store?.getItem(THEME_KEY);
    return theme === "light" || theme === "dark" ? theme : undefined;
  } catch {
    return undefined;
  }
}

export function writeTheme(theme: Theme, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(THEME_KEY, theme);
  } catch {
    // The choice still applies for this visit.
  }
}

/** Words per session, from Settings; anything unexpected falls back to the default. */
export function readSessionSize(store: Storage | undefined = storage()): number {
  try {
    const size = Number(store?.getItem(SESSION_SIZE_KEY));
    return (SESSION_SIZES as readonly number[]).includes(size) ? size : DEFAULT_SESSION_SIZE;
  } catch {
    return DEFAULT_SESSION_SIZE;
  }
}

export function writeSessionSize(size: number, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(SESSION_SIZE_KEY, String(size));
  } catch {
    // The choice still applies for this visit.
  }
}

/** The tenses a learner can opt into, in the order Settings lists them. */
export const OPTIONAL_TENSES = TENSES.filter(
  (tense): tense is Exclude<Tense, "presente"> => tense !== "presente",
);

/**
 * The tenses opted into in Settings, beyond the present, which every learner
 * has: [] until the class reaches the pretérito perfecto or the futuro, then
 * those, always in the order of TENSES whatever order they were ticked in.
 */
export function readTenses(store: Storage | undefined = storage()): Tense[] {
  try {
    const raw = store?.getItem(TENSES_KEY);
    const saved = raw ? (JSON.parse(raw) as unknown[]) : [];
    return OPTIONAL_TENSES.filter((tense) => Array.isArray(saved) && saved.includes(tense));
  } catch {
    return [];
  }
}

export function writeTenses(tenses: Tense[], store: Storage | undefined = storage()): void {
  try {
    store?.setItem(TENSES_KEY, JSON.stringify(tenses));
  } catch {
    // The choice still applies for this visit.
  }
}

/**
 * The Custom practice screen's choices, kept for next time. Empty lists mean
 * "All". Ids are stored as given; the screen drops any it no longer knows.
 */
export interface CustomChoice {
  words: "all" | "problems";
  exercises: string[];
  tags: string[];
  /** Verb tenses, shown once a tense beyond the present is opted into. */
  tenses: string[];
  /**
   * Listening (Dictation) rather than Reading. `exercises` is the reading choice,
   * kept while listening so switching back finds it as it was.
   */
  listening: boolean;
}

export const DEFAULT_CUSTOM: CustomChoice = {
  words: "all",
  exercises: [],
  tags: [],
  tenses: [],
  listening: false,
};

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

export function readCustom(store: Storage | undefined = storage()): CustomChoice {
  try {
    const raw = store?.getItem(CUSTOM_KEY);
    if (!raw) return DEFAULT_CUSTOM;
    const parsed = JSON.parse(raw) as Partial<Record<keyof CustomChoice, unknown>>;
    return {
      words: parsed.words === "problems" ? "problems" : "all",
      exercises: strings(parsed.exercises),
      tags: strings(parsed.tags),
      tenses: strings(parsed.tenses),
      listening: parsed.listening === true,
    };
  } catch {
    return DEFAULT_CUSTOM;
  }
}

export function writeCustom(choice: CustomChoice, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(CUSTOM_KEY, JSON.stringify(choice));
  } catch {
    // The choice still applies for this visit.
  }
}

/**
 * The voice chosen for Dictation, by its voiceURI; undefined for Automatic,
 * which is stored as an empty string (the storage here has no remove).
 */
export function readDictationVoice(store: Storage | undefined = storage()): string | undefined {
  try {
    return store?.getItem(DICTATION_VOICE_KEY) || undefined;
  } catch {
    return undefined;
  }
}

export function writeDictationVoice(
  voiceURI: string | undefined,
  store: Storage | undefined = storage(),
): void {
  try {
    store?.setItem(DICTATION_VOICE_KEY, voiceURI ?? "");
  } catch {
    // The choice still applies for this visit.
  }
}

/** The date of the last release note dismissed on this device, if any. */
export function readNoteDismissed(store: Storage | undefined = storage()): string | undefined {
  try {
    const date = store?.getItem(NOTE_DISMISSED_KEY);
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  } catch {
    return undefined;
  }
}

export function writeNoteDismissed(date: string, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(NOTE_DISMISSED_KEY, date);
  } catch {
    // Dismissed for this visit; it may show again next time.
  }
}

/** When Home last asked which build is live (ms since the epoch), if ever. */
export function readUpdateChecked(store: Storage | undefined = storage()): number | undefined {
  try {
    const value = Number(store?.getItem(UPDATE_CHECKED_KEY));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

export function writeUpdateChecked(time: number, store: Storage | undefined = storage()): void {
  try {
    store?.setItem(UPDATE_CHECKED_KEY, String(time));
  } catch {
    // It will simply ask again next time.
  }
}

type RemovableStorage = Storage & Pick<globalThis.Storage, "removeItem">;

/** Session storage: survives the reload onto a new build, not closing the app. */
function sessionStore(): RemovableStorage | undefined {
  try {
    return globalThis.sessionStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/** Note that the app is about to reload onto a newer build, so Home can say so after. */
export function markJustUpdated(store: RemovableStorage | undefined = sessionStore()): void {
  try {
    store?.setItem(JUST_UPDATED_KEY, "1");
  } catch {
    // The update still happens; it just is not announced.
  }
}

/** Whether the app has just reloaded onto a newer build. Reading it clears it: said once. */
export function takeJustUpdated(store: RemovableStorage | undefined = sessionStore()): boolean {
  try {
    const updated = store?.getItem(JUST_UPDATED_KEY) === "1";
    if (updated) store?.removeItem(JUST_UPDATED_KEY);
    return updated;
  } catch {
    return false;
  }
}

/** Saved progress, or empty progress if there is none or it cannot be read. */
export function readProgress(store: Storage | undefined = storage()): ProgressBlob {
  try {
    const raw = store?.getItem(PROGRESS_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = progressBlobSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_PROGRESS;
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function writeProgress(
  progress: ProgressBlob,
  store: Storage | undefined = storage(),
): void {
  try {
    store?.setItem(
      PROGRESS_KEY,
      JSON.stringify({ ...progress, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Storage full or blocked: keep going with what is in memory.
  }
}

/**
 * Ask the browser not to clear this site's storage under pressure. Safari in
 * particular deletes storage for sites not visited in a week unless the app is
 * installed to the home screen; this is a request the browser may refuse.
 */
export function requestPersistentStorage(): void {
  void globalThis.navigator?.storage?.persist?.().catch(() => undefined);
}
