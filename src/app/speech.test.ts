import { describe, expect, it } from "vite-plus/test";
import { isSpainVoice, spanishVoices, type VoiceLike } from "./speech.ts";

const voice = (name: string, lang: string, localService = true): VoiceLike => ({
  name,
  lang,
  localService,
});

describe("spanishVoices", () => {
  it("keeps only Spanish, Spain's first, then on-device before online", () => {
    const voices = [
      voice("English", "en-US"),
      voice("Mexico", "es-MX"),
      voice("Spain online", "es-ES", false),
      voice("Spain", "es-ES"),
      voice("US Spanish online", "es-US", false),
      voice("Catalan", "ca-ES"),
    ];
    expect(spanishVoices(voices).map((v) => v.name)).toEqual([
      "Spain",
      "Spain online",
      "Mexico",
      "US Spanish online",
    ]);
  });

  it("reads Android's underscored tags and a bare es", () => {
    const voices = [voice("Bare", "es"), voice("Android", "es_ES")];
    expect(spanishVoices(voices).map((v) => v.name)).toEqual(["Android", "Bare"]);
    expect(isSpainVoice(voice("Android", "es_ES"))).toBe(true);
  });

  it("puts Apple's character voices last", () => {
    const voices = [
      voice("Eddy (Spanish (Spain))", "es-ES"),
      voice("Paulina", "es-MX"),
      voice("Mónica", "es-ES"),
    ];
    expect(spanishVoices(voices).map((v) => v.name)).toEqual([
      "Mónica",
      "Paulina",
      "Eddy (Spanish (Spain))",
    ]);
  });

  it("is empty with no Spanish voice", () => {
    expect(spanishVoices([voice("English", "en-GB")])).toEqual([]);
  });
});
