/**
 * Print every verb's futuro simple with its English, for reading through.
 *
 *   node scripts/render-future.ts
 *
 * One line per verb: the yo form (marked when irregular), then yo and él/ella
 * in Spanish and English. Reading it is the check a validator cannot make:
 * that "she will brush her teeth" and "I will have lunch" read as English.
 */
import { readFileSync } from "node:fs";
import { dictionarySchema, type VerbEntry } from "../src/lib/schema.ts";
import { future, futureForm } from "../src/lib/sentences/conjugate.ts";
import { futureVerb } from "../src/lib/sentences/english.ts";

const dictionary = dictionarySchema.parse(
  JSON.parse(readFileSync("data/dictionary.json", "utf8")),
).entries;
const verbs = dictionary.filter((entry): entry is VerbEntry => entry.pos === "verb");

const pad = (text: string, width: number) => text.padEnd(width);
let irregular = 0;
for (const verb of verbs) {
  const made = future(verb, dictionary);
  if (made?.irregular) irregular++;
  const mark = made?.irregular ? `* (not ${made.regular})` : "";
  const en = verb.en[0]!;
  const spanish =
    futureForm(verb, "yo", dictionary) && futureForm(verb, "el", dictionary)
      ? `${futureForm(verb, "yo", dictionary)} / ${futureForm(verb, "el", dictionary)}`
      : "(built by the gustar frames: me gustará)";
  const english = `I ${futureVerb(en, "yo")} / she ${futureVerb(en, "el", "f")}`;
  console.log(
    `${pad(verb.es, 20)} ${pad(`${made?.form ?? "?"} ${mark}`, 24)} ${pad(spanish, 48)} ${english}`,
  );
}
console.log(`\n${verbs.length} verbs, ${irregular} with an irregular futuro (*)`);
