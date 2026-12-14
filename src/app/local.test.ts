import { describe, expect, it } from "vite-plus/test";
import {
  readTenses,
  TENSES_KEY,
  writeTenses,
  CUSTOM_KEY,
  DEFAULT_CUSTOM,
  EMPTY_PROGRESS,
  LOCAL_USER,
  NAME_KEY,
  PROGRESS_KEY,
  markJustUpdated,
  readCustom,
  readDictationVoice,
  readNoteDismissed,
  readName,
  readProgress,
  readUpdateChecked,
  takeJustUpdated,
  writeCustom,
  writeDictationVoice,
  writeNoteDismissed,
  writeName,
  writeProgress,
  writeUpdateChecked,
} from "./local.ts";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    data,
  };
}

const record = {
  userId: LOCAL_USER,
  entryId: "abuelo",
  direction: "en→es" as const,
  due: "2026-09-18",
  interval: 1,
  ease: 2.5,
  reps: 1,
  lapses: 0,
};

describe("local progress", () => {
  it("starts empty when nothing has been saved", () => {
    expect(readProgress(memoryStorage())).toEqual(EMPTY_PROGRESS);
  });

  it("round-trips what was saved", () => {
    const store = memoryStorage();
    writeProgress({ userId: LOCAL_USER, entries: { abuelo: { "en→es": record } } }, store);
    expect(readProgress(store).entries.abuelo?.["en→es"]).toEqual(record);
  });

  it("starts empty rather than failing on unreadable data", () => {
    expect(readProgress(memoryStorage({ [PROGRESS_KEY]: "{not json" }))).toEqual(EMPTY_PROGRESS);
    expect(readProgress(memoryStorage({ [PROGRESS_KEY]: '{"entries": 3}' }))).toEqual(
      EMPTY_PROGRESS,
    );
  });

  it("survives storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readProgress(broken)).toEqual(EMPTY_PROGRESS);
    expect(() => {
      writeProgress(EMPTY_PROGRESS, broken);
    }).not.toThrow();
  });
});

describe("local name", () => {
  it("is absent until one is saved, and trimmed when it is", () => {
    const store = memoryStorage();
    expect(readName(store)).toBeUndefined();
    writeName("  Dylan ", store);
    expect(store.data.get(NAME_KEY)).toBe("Dylan");
    expect(readName(store)).toBe("Dylan");
  });

  it("treats a blank name as no name", () => {
    expect(readName(memoryStorage({ [NAME_KEY]: "   " }))).toBeUndefined();
  });
});

describe("verb tenses", () => {
  it("is the present only until the perfecto is ticked", () => {
    const store = memoryStorage();
    expect(readTenses(store)).toEqual([]);
    writeTenses(["perfecto"], store);
    expect(readTenses(store)).toEqual(["perfecto"]);
    writeTenses([], store);
    expect(readTenses(store)).toEqual([]);
  });

  it("keeps the futuro beside the perfecto, in Settings order whatever the order ticked", () => {
    const store = memoryStorage();
    writeTenses(["futuro"], store);
    expect(readTenses(store)).toEqual(["futuro"]);
    writeTenses(["futuro", "perfecto"], store);
    expect(readTenses(store)).toEqual(["perfecto", "futuro"]);
  });

  it("ignores anything it cannot read", () => {
    expect(readTenses(memoryStorage({ [TENSES_KEY]: "not json" }))).toEqual([]);
    expect(readTenses(memoryStorage({ [TENSES_KEY]: '"perfecto"' }))).toEqual([]);
    expect(readTenses(memoryStorage({ [TENSES_KEY]: '["presente", "pasado"]' }))).toEqual([]);
  });
});

describe("custom practice choices", () => {
  it("round-trips what was saved", () => {
    const store = memoryStorage();
    const choice = {
      words: "problems" as const,
      exercises: ["gap"],
      tags: ["food"],
      tenses: ["perfecto"],
      listening: true,
    };
    writeCustom(choice, store);
    expect(readCustom(store)).toEqual(choice);
  });

  it("falls back to All for anything unreadable", () => {
    expect(readCustom(memoryStorage())).toEqual(DEFAULT_CUSTOM);
    expect(readCustom(memoryStorage({ [CUSTOM_KEY]: "{not json" }))).toEqual(DEFAULT_CUSTOM);
    expect(
      readCustom(
        memoryStorage({ [CUSTOM_KEY]: '{"words": 3, "exercises": [1, "gap"], "tags": "x"}' }),
      ),
    ).toEqual({ words: "all", exercises: ["gap"], tags: [], tenses: [], listening: false });
  });
});

describe("Dictation voice", () => {
  it("remembers a chosen voice, and Automatic as none", () => {
    const store = memoryStorage();
    expect(readDictationVoice(store)).toBeUndefined();
    writeDictationVoice("com.apple.voice.enhanced.es-ES.Monica", store);
    expect(readDictationVoice(store)).toBe("com.apple.voice.enhanced.es-ES.Monica");
    writeDictationVoice(undefined, store);
    expect(readDictationVoice(store)).toBeUndefined();
  });
});

describe("dismissed release note", () => {
  it("remembers the date of the note dismissed, and ignores anything else", () => {
    const store = memoryStorage();
    expect(readNoteDismissed(store)).toBeUndefined();
    writeNoteDismissed("2026-10-13", store);
    expect(readNoteDismissed(store)).toBe("2026-10-13");
    expect(
      readNoteDismissed(memoryStorage({ "vlc-spanish:note-dismissed": "soon" })),
    ).toBeUndefined();
  });
});

describe("update check", () => {
  it("remembers when it last checked, and ignores anything that is not a time", () => {
    const store = memoryStorage();
    expect(readUpdateChecked(store)).toBeUndefined();
    writeUpdateChecked(1_800_000_000_000, store);
    expect(readUpdateChecked(store)).toBe(1_800_000_000_000);
    expect(
      readUpdateChecked(memoryStorage({ "vlc-spanish:update-checked": "soon" })),
    ).toBeUndefined();
  });

  it("says Updated once after the reload, then not again", () => {
    const store = memoryStorage();
    expect(takeJustUpdated(store)).toBe(false);
    markJustUpdated(store);
    expect(takeJustUpdated(store)).toBe(true);
    expect(takeJustUpdated(store)).toBe(false);
  });
});
