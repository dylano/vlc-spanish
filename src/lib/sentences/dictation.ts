import { foldAccents } from "../normalize.ts";
import type { Result } from "../grade.ts";

/**
 * Checking a dictation: what was typed against the sentence that was read out,
 * word by word. Capitals and punctuation never count; accents do, as everywhere
 * else in the app, but a sentence wrong only in its accents (or an ñ typed as
 * n) is "almost". Words are lined up by the longest run they share, so a word
 * left out or one extra does not throw off every word after it.
 */

/** How one word came out. */
export type WordMark =
  /** Written as said. */
  | "same"
  /** The right word, but an accent (or the ñ) missing or wrong. */
  | "accent"
  /** In what was said, but not written: left out, or misheard as something else. */
  | "missed"
  /** Written, but not said. */
  | "wrong";

/** A piece of a sentence: a word with its mark, or the space between words. */
export interface DictationPiece {
  text: string;
  /** Absent for the spaces and line breaks between words, and for lone punctuation. */
  mark?: WordMark;
}

export interface DictationCheck {
  result: Result;
  /** What was typed, marked. */
  given: DictationPiece[];
  /** What was said, marked. */
  said: DictationPiece[];
}

/**
 * One word of a sentence's shape, the hint after a second replay (board L2 on
 * the Dictation mockups): how many letters it has, and any ¿ ¡ before it or
 * ? ! after it, which say what kind of sentence it is without giving words away.
 * Other punctuation is left out.
 */
export interface ShapeWord {
  letters: number;
  before?: string;
  after?: string;
}

export function sentenceShape(sentence: string): ShapeWord[] {
  return sentence
    .trim()
    .split(/\s+/)
    .map((word) => {
      const letters = word.normalize("NFC").match(/[\p{L}\p{N}]/gu)?.length ?? 0;
      const before = /^[¿¡]+/.exec(word)?.[0];
      const after = /[?!]+$/.exec(word.replace(/[.,;:"'’”»)]+$/, ""))?.[0];
      return { letters, ...(before ? { before } : {}), ...(after ? { after } : {}) };
    })
    .filter((word) => word.letters > 0);
}

/** A word as compared: lowercase, without the punctuation around it. */
function wordKey(word: string): string {
  return word
    .normalize("NFC")
    .toLowerCase()
    .replace(/^[¿¡"'‘’“”«(—-]+/, "")
    .replace(/[.,;:!?"'‘’“”»)—-]+$/, "");
}

/** Words and the spaces between them; only the words carry a key. */
function pieces(text: string): { text: string; key?: string }[] {
  return text
    .trim()
    .split(/(\s+)/)
    .filter((part) => part !== "")
    .map((part) => {
      const key = /\s/.test(part) ? "" : wordKey(part);
      return key ? { text: part, key } : { text: part };
    });
}

/**
 * Pairs of word positions (said, given) in the longest run of words the two
 * share, ignoring accents, in order.
 */
function align(said: string[], given: string[]): [number, number][] {
  const loose = (word: string) => foldAccents(word);
  const rows = said.length;
  const cols = given.length;
  // lengths[i][j]: the longest shared run of said[i..] and given[j..].
  const lengths = Array.from({ length: rows + 1 }, () => new Array<number>(cols + 1).fill(0));
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      lengths[i]![j] =
        loose(said[i]!) === loose(given[j]!)
          ? lengths[i + 1]![j + 1]! + 1
          : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (loose(said[i]!) === loose(given[j]!)) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (lengths[i + 1]![j]! >= lengths[i]![j + 1]!) {
      i++;
    } else {
      j++;
    }
  }
  return pairs;
}

/** Check what was typed against the sentence that was said. */
export function checkDictation(typed: string, sentence: string): DictationCheck {
  const said = pieces(sentence);
  const given = pieces(typed);
  const saidWords = said.flatMap((piece, index) => (piece.key ? [index] : []));
  const givenWords = given.flatMap((piece, index) => (piece.key ? [index] : []));

  const saidMarks = new Map<number, WordMark>(saidWords.map((index) => [index, "missed"]));
  const givenMarks = new Map<number, WordMark>(givenWords.map((index) => [index, "wrong"]));
  for (const [s, g] of align(
    saidWords.map((index) => said[index]!.key!),
    givenWords.map((index) => given[index]!.key!),
  )) {
    const mark = said[saidWords[s]!]!.key === given[givenWords[g]!]!.key ? "same" : "accent";
    saidMarks.set(saidWords[s]!, mark);
    givenMarks.set(givenWords[g]!, mark);
  }

  const marks = [...saidMarks.values(), ...givenMarks.values()];
  const result: Result =
    givenWords.length === 0 || marks.some((mark) => mark === "missed" || mark === "wrong")
      ? "wrong"
      : marks.includes("accent")
        ? "hard"
        : "correct";

  const marked = (list: { text: string }[], byIndex: Map<number, WordMark>) =>
    list.map(({ text }, index): DictationPiece => {
      const mark = byIndex.get(index);
      return mark ? { text, mark } : { text };
    });
  return { result, given: marked(given, givenMarks), said: marked(said, saidMarks) };
}
