/**
 * The small amount of English grammar sentence rendering needs. Frames supply
 * word order; this supplies the forms that change with the subject or number.
 */

/** Grammatical subjects, keyed like verb `forms` in the dictionary. */
export const SUBJECTS = ["yo", "tu", "el", "nosotros", "vosotros", "ellos"] as const;
export type Subject = (typeof SUBJECTS)[number];

/** Gender of a third-person subject, for his/her. "mf" reads as their. */
export type SubjectGender = "m" | "f" | "mf";

const PRONOUN: Record<Subject, string> = {
  yo: "I",
  tu: "you",
  el: "he",
  nosotros: "we",
  // English "you" cannot tell tú from vosotros, so the plural is marked.
  vosotros: "you (plural)",
  ellos: "they",
};

export function subjectPronoun(subject: Subject, gender: SubjectGender = "m"): string {
  if (subject === "el") return gender === "f" ? "she" : gender === "mf" ? "they" : "he";
  return PRONOUN[subject];
}

function possessive(subject: Subject, gender: SubjectGender): string {
  switch (subject) {
    case "yo":
      return "my";
    case "tu":
    case "vosotros":
      return "your";
    case "el":
      return gender === "f" ? "her" : gender === "mf" ? "their" : "his";
    case "nosotros":
      return "our";
    case "ellos":
      return "their";
  }
}

const IRREGULAR_THIRD: Record<string, string> = { be: "is", have: "has", do: "does", go: "goes" };

function thirdPerson(verb: string): string {
  if (IRREGULAR_THIRD[verb]) return IRREGULAR_THIRD[verb];
  if (/(s|sh|ch|x|z|o)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/**
 * Inflect an English infinitive gloss ("to brush one's teeth") for a subject:
 * "brushes her teeth". Only the first word changes, plus "one's".
 */
export function inflectVerb(gloss: string, subject: Subject, gender: SubjectGender = "m"): string {
  const [verb = "", ...rest] = gloss.replace(/^to\s+/, "").split(" ");
  let head = verb;
  if (verb === "be") {
    head = subject === "yo" ? "am" : subject === "el" && gender !== "mf" ? "is" : "are";
  } else if (subject === "el" && gender !== "mf") {
    head = thirdPerson(verb);
  }
  return [head, ...rest].join(" ").replace(/\bone's\b/g, possessive(subject, gender));
}

/**
 * The bare verb after do-support: "Does your mother {buy} the bread?". Only
 * "one's" follows the subject.
 */
export function baseVerb(gloss: string, subject: Subject, gender: SubjectGender = "m"): string {
  return gloss.replace(/^to\s+/, "").replace(/\bone's\b/g, possessive(subject, gender));
}

/**
 * The negative of an infinitive gloss for a subject: "doesn't like",
 * "don't go to bed", "isn't". English needs do-support where Spanish just puts
 * "no" before the verb, so a frame asks for it with {v:not}.
 */
export function negateVerb(gloss: string, subject: Subject, gender: SubjectGender = "m"): string {
  const [verb = "", ...rest] = gloss.replace(/^to\s+/, "").split(" ");
  const third = subject === "el" && gender !== "mf";
  const head =
    verb === "be"
      ? subject === "yo"
        ? "am not"
        : third
          ? "isn't"
          : "aren't"
      : `${third ? "doesn't" : "don't"} ${verb}`;
  return [head, ...rest].join(" ").replace(/\bone's\b/g, possessive(subject, gender));
}

/**
 * English past participles that are not verb + -ed. American spelling and
 * forms, as the dictionary's glosses use (practice, gotten).
 */
const IRREGULAR_PARTICIPLE: Record<string, string> = {
  be: "been",
  begin: "begun",
  break: "broken",
  bring: "brought",
  buy: "bought",
  catch: "caught",
  choose: "chosen",
  come: "come",
  cut: "cut",
  do: "done",
  draw: "drawn",
  drink: "drunk",
  drive: "driven",
  eat: "eaten",
  fall: "fallen",
  feel: "felt",
  find: "found",
  fly: "flown",
  forget: "forgotten",
  get: "gotten",
  give: "given",
  go: "gone",
  have: "had",
  hear: "heard",
  hold: "held",
  keep: "kept",
  know: "known",
  leave: "left",
  lose: "lost",
  make: "made",
  meet: "met",
  pay: "paid",
  put: "put",
  read: "read",
  ride: "ridden",
  run: "run",
  say: "said",
  see: "seen",
  sell: "sold",
  send: "sent",
  set: "set",
  sing: "sung",
  sit: "sat",
  sleep: "slept",
  speak: "spoken",
  spend: "spent",
  stand: "stood",
  swim: "swum",
  take: "taken",
  teach: "taught",
  tell: "told",
  think: "thought",
  throw: "thrown",
  understand: "understood",
  wake: "woken",
  wear: "worn",
  win: "won",
  write: "written",
};

/** Verbs that double their last consonant before -ed: preferred, stopped. */
const DOUBLES = new Set(["prefer", "stop", "plan", "shop", "chat", "drop", "admit", "refer"]);

/** The past participle of one English verb: eaten, studied, danced, played. */
export function pastParticiple(verb: string): string {
  if (IRREGULAR_PARTICIPLE[verb]) return IRREGULAR_PARTICIPLE[verb];
  if (DOUBLES.has(verb)) return `${verb}${verb.at(-1)}ed`;
  if (verb.endsWith("e")) return `${verb}d`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ied`;
  return `${verb}ed`;
}

/**
 * An infinitive gloss as a past participle phrase: "to brush one's teeth" →
 * "brushed her teeth". What follows have or has in "she has brushed her teeth",
 * and after the subject in a question: "Has she brushed her teeth?".
 */
export function participleGloss(
  gloss: string,
  subject: Subject,
  gender: SubjectGender = "m",
): string {
  const [verb = "", ...rest] = gloss.replace(/^to\s+/, "").split(" ");
  return [pastParticiple(verb), ...rest]
    .join(" ")
    .replace(/\bone's\b/g, possessive(subject, gender));
}

/** Have or has, for the subject: "she has", but "they have" for a person of either gender. */
export function perfectAuxiliary(subject: Subject, gender: SubjectGender = "m"): "have" | "has" {
  return subject === "el" && gender !== "mf" ? "has" : "have";
}

/** The present perfect of an infinitive gloss for a subject: "has eaten", "have gotten up". */
export function perfectVerb(gloss: string, subject: Subject, gender: SubjectGender = "m"): string {
  return `${perfectAuxiliary(subject, gender)} ${participleGloss(gloss, subject, gender)}`;
}

/** Its negative: "hasn't eaten", "haven't gone to bed". */
export function negatePerfectVerb(
  gloss: string,
  subject: Subject,
  gender: SubjectGender = "m",
): string {
  return `${perfectAuxiliary(subject, gender)}n't ${participleGloss(gloss, subject, gender)}`;
}

/**
 * The future of an infinitive gloss for a subject: "will eat", "will brush her
 * teeth". Will never changes with the subject, so only "one's" does. A question
 * puts will before the subject and the bare verb after: "Will she {v:base}?".
 */
export function futureVerb(gloss: string, subject: Subject, gender: SubjectGender = "m"): string {
  return `will ${baseVerb(gloss, subject, gender)}`;
}

/** Its negative: "won't eat", "won't go to bed". */
export function negateFutureVerb(
  gloss: string,
  subject: Subject,
  gender: SubjectGender = "m",
): string {
  return `won't ${baseVerb(gloss, subject, gender)}`;
}

const IRREGULAR_PLURAL: Record<string, string> = {
  // Nouns in -o are split: tomato and potato take -es, photo and piano take -s,
  // so the ones the dictionary uses are listed rather than guessed at.
  tomato: "tomatoes",
  potato: "potatoes",
  // Fish and seafood that do not change: "squids" is not what a menu says.
  squid: "squid",
  salmon: "salmon",
  tuna: "tuna",
  shrimp: "shrimp",
  // Usually unchanged in the plural, like the fish above.
  zucchini: "zucchini",
  man: "men",
  woman: "women",
  child: "children",
  person: "people",
  wife: "wives",
  knife: "knives",
  // In-laws pluralize the person, not "law".
  "father-in-law": "fathers-in-law",
  "mother-in-law": "mothers-in-law",
  "brother-in-law": "brothers-in-law",
  "sister-in-law": "sisters-in-law",
};

/** Plural of an English noun phrase; only the last word changes ("fashion designers"). */
export function pluralize(noun: string): string {
  const words = noun.split(" ");
  const last = words.pop() ?? "";
  let plural: string;
  if (IRREGULAR_PLURAL[last]) plural = IRREGULAR_PLURAL[last];
  else if (/(s|sh|ch|x|z)$/.test(last)) plural = `${last}es`;
  else if (/[^aeiou]y$/.test(last)) plural = `${last.slice(0, -1)}ies`;
  else plural = `${last}s`;
  return [...words, plural].join(" ");
}

/** "a" or "an" before a noun phrase, by its sound rather than its first letter. */
export function indefiniteArticle(noun: string): "a" | "an" {
  const lower = noun.toLowerCase();
  if (/^(uni|use|usu|eu|one)/.test(lower)) return "a";
  if (/^(hour|honest|honour|honor)/.test(lower)) return "an";
  return /^[aeiou]/.test(lower) ? "an" : "a";
}
