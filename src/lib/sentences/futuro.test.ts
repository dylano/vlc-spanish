import { describe, expect, it } from "vite-plus/test";
import { entries } from "../../app/dictionary.ts";
import { sentences } from "../../app/sentences.ts";
import type { ProgressBlob, VerbEntry } from "../schema.ts";
import {
  buildGapSession,
  buildMistakeSession,
  buildMixedSession,
  buildTranslateSession,
  DEFAULT_CONFIG,
  isMatchRound,
  TENSE_SHARE,
  tenseOdds,
  type QuizConfig,
  type SessionItem,
} from "../session.ts";
import { futureForm } from "./conjugate.ts";
import { SUBJECTS } from "./english.ts";
import {
  checkFrame,
  frameSchema,
  frameTense,
  renderFrame,
  sessionFrames,
  type Frame,
  type FrameInput,
} from "./frames.ts";
import { gapTargets, gradeGap, type Gap } from "./gap.ts";
import { renderMistake } from "./mistake.ts";
import { moreLikeThis } from "./translate.ts";

function seeded(seed: number): () => number {
  let state = (seed * 2_654_435_761) % 4_294_967_296;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

const context = (seed: number) => ({
  dictionary: entries,
  glue: sentences.glue,
  random: seeded(seed),
});
const frame = (id: string) => sentences.frames.find((f) => f.id === id) as Frame;
const entry = (id: string) => entries.find((e) => e.id === id)!;
const futureFrames = sentences.frames.filter((f) => frameTense(f) === "futuro");

/** A one-blank gap on a frame's verb, with some slots pinned. */
function verbGap(frameId: string, fixed: Record<string, string>, seed = 1): Gap {
  const sentence = renderFrame(frame(frameId), context(seed), fixed)!;
  const blank = { slot: "v", entryId: sentence.fills.v!, expected: sentence.slots.v!.accepts[0]! };
  return { sentence, blanks: [blank] };
}
const grade = (gap: Gap, given: string) =>
  gradeGap(gap, gap.blanks[0]!, given, entry(gap.blanks[0]!.entryId), entries);

describe("frames in the futuro simple", () => {
  it("are told apart from the other tenses", () => {
    expect(futureFrames.length).toBeGreaterThan(0);
    for (const f of futureFrames) expect(f.grammar[0]).toBe("futuro-simple");
  });

  it("all render", () => {
    for (const f of futureFrames) expect(renderFrame(f, context(5)), f.id).toBeTruthy();
  });

  it("say will in English, won't in the negative, and will first in a question", () => {
    const back = renderFrame(frame("futuro-relative"), context(1), {
      n: "padre",
      v: "volver",
      t: "pronto",
    })!;
    expect(back.es).toMatch(/^Mi (padre|madre) volverá pronto\.$/);
    expect(back.en).toMatch(/^My (father|mother) will return soon\.$/);
    const not = renderFrame(frame("futuro-not"), context(2), { v: "trabajar" })!;
    expect(not.es).toMatch(/ no (trabajaré|trabajarás|trabajaremos|trabajaréis|trabajarán)\.$/);
    expect(not.en).toMatch(/ won't work /);
    const asked = renderFrame(frame("futuro-question"), context(3), { v: "salir" })!;
    expect(asked.es).toMatch(/^¿(Saldrás|Saldréis) /);
    expect(asked.en).toMatch(/^Will you( \(plural\))? go out /);
  });

  it("put an object pronoun before the verb: lo compraré", () => {
    const made = renderFrame(frame("futuro-buy-it"), context(4), { c: "pan" })!;
    expect(made.es).toMatch(/^¿Comprarás el pan\?\nSí, lo compraré /);
    expect(made.en).toMatch(/^Will you buy the bread\?\nYes, I will buy it /);
  });

  it("carry an irregular stem through a phrase: tendré que", () => {
    const made = renderFrame(frame("futuro-have-to"), context(6), { a: "estudiar" })!;
    expect(made.es).toMatch(/(tendré|tendrás|tendremos|tendréis|tendrán) que estudiar/);
  });

  it("allow will apart for a verb in the futuro, but never the participle", () => {
    const parse = (en: string, tense?: "futuro") =>
      frameSchema.parse({
        id: "check",
        grammar: ["test"],
        subjects: ["tu"],
        es: "¿{v}?",
        en,
        slots: { v: { kind: "verb", ids: ["comer"], subject: "@", ...(tense ? { tense } : {}) } },
        cloze: ["v"],
      } satisfies FrameInput);
    expect(checkFrame(parse("{v:aux} {S} {v:base}?", "futuro"), context(1)).errors).toEqual([]);
    expect(checkFrame(parse("{v:aux} {S} {v:pp}?", "futuro"), context(1)).errors.join()).toMatch(
      /only for a verb in the perfecto/,
    );
    expect(checkFrame(parse("{v:aux} {S} {v:base}?"), context(1)).errors.join()).toMatch(
      /only for a verb in the perfecto or the futuro/,
    );
  });
});

describe("a gap in the futuro simple", () => {
  const back = verbGap("futuro-relative", { n: "padre", v: "volver", t: "pronto" });
  const out = verbGap("futuro-relative", { n: "padre", v: "salir", t: "pronto" }, 2);

  it("wants the futuro", () => {
    expect(back.blanks[0]!.expected).toBe("volverá");
    expect(grade(back, "volverá").result).toBe("correct");
  });

  it("says when the present or the perfecto was typed instead", () => {
    expect(grade(back, "vuelve")).toMatchObject({
      result: "wrong",
      note: "here it is the futuro: volverá",
    });
    expect(grade(back, "ha vuelto").note).toBe("here it is the futuro: volverá");
  });

  it("says when an irregular stem was made regular", () => {
    expect(out.blanks[0]!.expected).toBe("saldrá");
    expect(grade(out, "salirá").note).toBe("the futuro of salir is irregular: saldrá, not salirá");
  });

  it("says when the infinitive was left without an ending", () => {
    expect(grade(back, "volver").note).toBe("the futuro adds an ending to the infinitive: volverá");
  });

  it("names the person when the ending is another person's", () => {
    expect(grade(back, "volveré").note).toMatch(/right verb, wrong person/);
  });

  it("calls a missing accent almost: volvera", () => {
    expect(grade(back, "volvera").result).toBe("hard");
  });

  it("says so the other way round, the futuro where the present belongs", () => {
    const present = verbGap("perfecto-relative-not", { n: "padre", v: "cenar" });
    expect(grade(present, "cenará").note).toBe("here it is the pretérito perfecto: ha cenado");
  });
});

describe("a mistake in the futuro simple", () => {
  const targets = gapTargets(futureFrames, { dictionary: entries });

  it("makes an irregular stem regular: salirá", () => {
    const found = Array.from({ length: 80 }, (_, seed) =>
      renderMistake("salir", targets, context(seed)),
    ).filter((m) => m?.kind === "future-stem");
    expect(found.length).toBeGreaterThan(0);
    for (const mistake of found) {
      expect(mistake!.wrong).toMatch(/salir(é|ás|á|emos|éis|án)(?!\p{L})/u);
    }
  });

  it("puts the verb in another person of the futuro, never another tense", () => {
    const found = Array.from({ length: 40 }, (_, seed) =>
      renderMistake("trabajar", targets, context(seed)),
    ).filter((m) => m?.kind === "person");
    expect(found.length).toBeGreaterThan(0);
    for (const mistake of found) expect(mistake!.wrong).toMatch(/^trabajar(é|ás|á|emos|éis|án)$/);
  });
});

describe("with the futuro simple not ticked", () => {
  const isFuturo = (frameId: string) => frameTense(frame(frameId)) === "futuro";
  // Belt and braces: any verb's futuro anywhere in the Spanish.
  const FUTURE_FORMS = new Set(
    entries.flatMap((e) =>
      e.pos === "verb"
        ? SUBJECTS.map((subject) => futureForm(e as VerbEntry, subject, entries) ?? "")
        : [],
    ),
  );
  FUTURE_FORMS.delete("");
  const hasFuture = (es: string) =>
    [...FUTURE_FORMS].some((form) =>
      new RegExp(`(^|[^\\p{L}])${form}($|[^\\p{L}])`, "iu").test(es),
    );

  it("leaves every futuro frame out, whatever the URL asks for", () => {
    for (const opted of [[], ["perfecto"]] as const) {
      for (const tense of ["futuro", "presente", "perfecto", "nonsense", null]) {
        const frames = sessionFrames(sentences.frames, { opted, tense });
        expect(frames.length).toBeGreaterThan(0);
        expect(
          frames.some((f) => frameTense(f) === "futuro"),
          String(tense),
        ).toBe(false);
      }
    }
  });

  it("can still be tried out by its grammar tag", () => {
    const tried = sessionFrames(sentences.frames, { opted: [], grammar: "futuro-simple" });
    expect(tried).toEqual(futureFrames);
  });

  const missed: ProgressBlob = { userId: "me", entries: {} };
  for (const word of entries.filter((e) => e.pos === "verb" || e.pos === "noun").slice(0, 80)) {
    missed.entries[word.id] = {
      "en→es": {
        userId: "me",
        entryId: word.id,
        direction: "en→es",
        due: "2026-11-01",
        interval: 1,
        ease: 2.3,
        reps: 2,
        lapses: 1,
        lastResult: "wrong",
        lastSeen: "2026-10-31",
      },
    };
  }
  const sentencesIn = (items: SessionItem[]) =>
    items.flatMap((item) => {
      if (isMatchRound(item)) return [];
      const made = item.gap?.sentence ?? item.mistake?.sentence ?? item.translation?.sentence;
      return made ? [made] : [];
    });

  it("has no futuro sentence in any kind of session", () => {
    const off = sessionFrames(sentences.frames, { opted: ["perfecto"] });
    let seen = 0;
    for (const scope of ["all", "due", "problems"] as const) {
      for (let seed = 1; seed <= 3; seed++) {
        const options = (format: QuizConfig["format"]) => ({
          entries,
          progress: scope === "problems" ? missed : { userId: "me", entries: {} },
          userId: "me",
          config: { ...DEFAULT_CONFIG, format, scope, size: 20 },
          today: "2026-12-05",
          random: seeded(seed),
          sentences: { frames: off, glue: sentences.glue },
        });
        const made = [
          ...sentencesIn(buildMixedSession(options("mixed"))),
          ...sentencesIn(buildGapSession(options("gap"))),
          ...sentencesIn(buildMistakeSession(options("mistake"))),
          ...sentencesIn(buildTranslateSession(options("translate"))),
        ];
        for (const sentence of made) {
          seen++;
          expect(isFuturo(sentence.frameId), sentence.es).toBe(false);
          expect(hasFuture(sentence.es), `${sentence.frameId}: ${sentence.es}`).toBe(false);
        }
      }
    }
    expect(seen).toBeGreaterThan(150);
  });

  it("never offers a futuro sentence through Practice more like this", () => {
    const off = sessionFrames(sentences.frames, { opted: [] });
    for (let seed = 1; seed <= 40; seed++) {
      const start = renderFrame(off[seed % off.length]!, context(seed));
      if (!start) continue;
      for (const made of moreLikeThis(start, off, context(seed + 100), [])) {
        expect(isFuturo(made.sentence.frameId), made.sentence.es).toBe(false);
      }
    }
  });
});

describe("a session for a learner who has ticked both tenses", () => {
  it("gives each later tense a third, the present the rest", () => {
    expect(TENSE_SHARE).toBeCloseTo(1 / 3);
    expect(tenseOdds(["presente", "futuro"])).toEqual([
      ["futuro", 1 / 3],
      ["presente", 1],
    ]);
    const both = tenseOdds(["presente", "perfecto", "futuro"]);
    expect(both.map(([tense]) => tense)).toEqual(["perfecto", "futuro", "presente"]);
    expect(both.map(([, upTo]) => upTo)).toEqual([1 / 3, 2 / 3, 1].map((n) => expect.closeTo(n)));
    // Without the present (Custom practice: perfecto and futuro), half each.
    expect(tenseOdds(["perfecto", "futuro"])).toEqual([
      ["perfecto", 0.5],
      ["futuro", 1],
    ]);
  });

  it("has about a third of its sentences in each tense", () => {
    const frames = sessionFrames(sentences.frames, { opted: ["perfecto", "futuro"] });
    const count = { presente: 0, perfecto: 0, futuro: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      const cards = buildTranslateSession({
        entries,
        progress: { userId: "me", entries: {} },
        userId: "me",
        config: { ...DEFAULT_CONFIG, format: "translate", scope: "all", size: 20 },
        today: "2026-12-05",
        random: seeded(seed),
        sentences: { frames, glue: sentences.glue },
      });
      for (const card of cards) {
        if (card.translation) count[frameTense(frame(card.translation.sentence.frameId))]++;
      }
    }
    const total = count.presente + count.perfecto + count.futuro;
    expect(total).toBeGreaterThan(100);
    for (const tense of ["presente", "perfecto", "futuro"] as const) {
      expect(count[tense] / total, tense).toBeGreaterThan(1 / 3 - 0.1);
      expect(count[tense] / total, tense).toBeLessThan(1 / 3 + 0.1);
    }
  });

  it("narrows to the tenses Custom practice names, only among those ticked", () => {
    const opted = ["perfecto", "futuro"] as const;
    const tensesOf = (tense: string) =>
      new Set(sessionFrames(sentences.frames, { opted, tense }).map(frameTense));
    expect(tensesOf("futuro")).toEqual(new Set(["futuro"]));
    expect(tensesOf("perfecto,futuro")).toEqual(new Set(["perfecto", "futuro"]));
    expect(tensesOf("presente,futuro")).toEqual(new Set(["presente", "futuro"]));
    const onlyFuturo = (tense: string) =>
      new Set(sessionFrames(sentences.frames, { opted: ["futuro"], tense }).map(frameTense));
    expect(onlyFuturo("perfecto,futuro")).toEqual(new Set(["futuro"]));
    expect(onlyFuturo("perfecto")).toEqual(new Set(["presente", "futuro"]));
  });
});
