import { describe, expect, it } from "vite-plus/test";
import { entries } from "../../app/dictionary.ts";
import { sentences } from "../../app/sentences.ts";
import {
  buildDictationSession,
  buildMixedSession,
  DEFAULT_CONFIG,
  isMatchRound,
  type Exercise,
  type QuizConfig,
} from "../session.ts";
import { checkDictation, sentenceShape, type DictationPiece } from "./dictation.ts";

/** The marked words only, as "word:mark". */
const words = (pieces: DictationPiece[]) =>
  pieces.filter((piece) => piece.mark).map((piece) => `${piece.text}:${piece.mark}`);

describe("checkDictation", () => {
  it("is correct whatever the capitals and punctuation", () => {
    const check = checkDictation(
      "mi hermana se levanta a las siete",
      "Mi hermana se levanta a las siete.",
    );
    expect(check.result).toBe("correct");
    expect(words(check.said).every((word) => word.endsWith(":same"))).toBe(true);
  });

  it("ignores the question marks of a question", () => {
    expect(checkDictation("Qué harán mañana", "¿Qué harán mañana?").result).toBe("correct");
  });

  it("marks a word left out and a word misheard", () => {
    const check = checkDictation(
      "mi hermana levanta a la siete",
      "Mi hermana se levanta a las siete.",
    );
    expect(check.result).toBe("wrong");
    expect(words(check.said)).toEqual([
      "Mi:same",
      "hermana:same",
      "se:missed",
      "levanta:same",
      "a:same",
      "las:missed",
      "siete.:same",
    ]);
    expect(words(check.given)).toEqual([
      "mi:same",
      "hermana:same",
      "levanta:same",
      "a:same",
      "la:wrong",
      "siete:same",
    ]);
  });

  it("is almost when only accents are wrong, an ñ typed as n included", () => {
    const check = checkDictation("Los sabados cocinais en casa", "Los sábados cocináis en casa.");
    expect(check.result).toBe("hard");
    expect(words(check.said)).toContain("sábados:accent");
    expect(words(check.said)).toContain("cocináis:accent");
    expect(checkDictation("Mi cunada no ha vuelto", "Mi cuñada no ha vuelto.").result).toBe("hard");
  });

  it("counts an accent added where there is none", () => {
    expect(checkDictation("Él come", "El come.").result).toBe("hard");
  });

  it("marks an extra word as wrong", () => {
    const check = checkDictation("Ya hemos cenado ya", "Ya hemos cenado.");
    expect(check.result).toBe("wrong");
    expect(words(check.given)).toEqual(["Ya:same", "hemos:same", "cenado:same", "ya:wrong"]);
  });

  it("reads a two-line sentence typed on one line", () => {
    const sentence = "¿Comprarás el helado?\nSí, lo compraré este fin de semana.";
    expect(
      checkDictation("Comprarás el helado? Sí, lo compraré este fin de semana", sentence).result,
    ).toBe("correct");
  });

  it("keeps the spaces and line breaks for showing the sentence", () => {
    const check = checkDictation("hola", "¿Comprarás?\nSí.");
    expect(check.said.map((piece) => piece.text).join("")).toBe("¿Comprarás?\nSí.");
  });

  it("is wrong when nothing was typed", () => {
    const check = checkDictation("  ", "Ya hemos cenado.");
    expect(check.result).toBe("wrong");
    expect(check.given).toEqual([]);
    expect(words(check.said)).toEqual(["Ya:missed", "hemos:missed", "cenado.:missed"]);
  });
});

describe("sentenceShape", () => {
  it("gives each word its letter count, accents and ñ as one letter", () => {
    expect(sentenceShape("Mi cuñada no ha vuelto.")).toEqual([
      { letters: 2 },
      { letters: 6 },
      { letters: 2 },
      { letters: 2 },
      { letters: 6 },
    ]);
  });

  it("keeps the marks of a question or an exclamation, and drops the rest", () => {
    expect(sentenceShape("¿Qué harás, Ana?")).toEqual([
      { letters: 3, before: "¿" },
      { letters: 5 },
      { letters: 3, after: "?" },
    ]);
    expect(sentenceShape("¡Qué bien!")).toEqual([
      { letters: 3, before: "¡" },
      { letters: 4, after: "!" },
    ]);
  });

  it("leaves out punctuation that stands alone", () => {
    expect(sentenceShape("Sí — claro.")).toEqual([{ letters: 2 }, { letters: 5 }]);
  });
});

describe("dictation sessions", () => {
  const seeded = (seed: number) => {
    let state = (seed * 2_654_435_761) % 4_294_967_296;
    return () => {
      state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      return state / 4_294_967_296;
    };
  };
  const options = (seed: number, config: Partial<QuizConfig>) => ({
    entries,
    progress: { userId: "dylan", entries: {} },
    userId: "dylan",
    config: { ...DEFAULT_CONFIG, size: 15, scope: "all" as const, ...config },
    today: "2026-12-11",
    random: seeded(seed),
    sentences,
  });
  const exercisesIn = (seed: number, config: Partial<QuizConfig>) =>
    buildMixedSession(options(seed, { format: "mixed", ...config })).map((item) =>
      isMatchRound(item) ? "match" : item.exercise,
    );

  it("builds a session of sentences to hear, from the first session", () => {
    const cards = buildDictationSession(options(1, { format: "dictation" }));
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.exercise).toBe("dictation");
      expect(card.translation!.sentence.es.length).toBeGreaterThan(0);
      // One speaker: never a two-line exchange.
      expect(card.translation!.sentence.es).not.toContain("\n");
    }
  });

  it("never comes up in General practice, nor in Custom practice's All types", () => {
    for (let seed = 1; seed <= 6; seed++) {
      expect(exercisesIn(seed, {})).not.toContain("dictation");
      expect(exercisesIn(seed, { exercises: [] })).not.toContain("dictation");
    }
  });

  it("is never mixed in with other exercises, even when chosen alongside them", () => {
    const chosen: Exercise[] = ["dictation", "gap", "typed"];
    for (let seed = 1; seed <= 6; seed++) {
      const found = exercisesIn(seed, { exercises: chosen });
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((exercise) => exercise === "gap" || exercise === "typed")).toBe(true);
    }
  });
});
