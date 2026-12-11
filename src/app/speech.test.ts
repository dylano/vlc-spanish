import { describe, expect, it } from "vite-plus/test";
import { isSpainVoice, spanishVoices, type VoiceLike } from "./speech.ts";

const voice = (name: string, lang: string, localService = true): VoiceLike => ({
  name,
  lang,
  localService,
});

describe("spanishVoices", () => {
  const mixed = [
    voice("English", "en-US"),
    voice("Mexico", "es-MX"),
    voice("Spain", "es-ES"),
    voice("Google español", "es-ES", false),
    voice("Google español de Estados Unidos", "es-US", false),
    voice("Catalan", "ca-ES"),
  ];

  it("keeps only Spanish, Spain's first, online voices leading while online", () => {
    expect(spanishVoices(mixed).map((v) => v.name)).toEqual([
      "Google español",
      "Spain",
      "Google español de Estados Unidos",
      "Mexico",
    ]);
  });

  it("puts online voices last while offline", () => {
    expect(spanishVoices(mixed, { online: false }).map((v) => v.name)).toEqual([
      "Spain",
      "Mexico",
      "Google español",
      "Google español de Estados Unidos",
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

  it("prefers a better-sounding version of an Apple voice", () => {
    const apple = (name: string, quality: string): VoiceLike => ({
      name,
      lang: "es-ES",
      localService: true,
      voiceURI: `com.apple.voice.${quality}.es-ES.Monica`,
    });
    const voices = [
      apple("Mónica", "super-compact"),
      apple("Mónica", "compact"),
      apple("Mónica (Enhanced)", "enhanced"),
      apple("Mónica (Premium)", "premium"),
    ];
    expect(spanishVoices(voices).map((v) => v.voiceURI)).toEqual([
      "com.apple.voice.premium.es-ES.Monica",
      "com.apple.voice.enhanced.es-ES.Monica",
      "com.apple.voice.compact.es-ES.Monica",
      "com.apple.voice.super-compact.es-ES.Monica",
    ]);
  });

  it("is empty with no Spanish voice", () => {
    expect(spanishVoices([voice("English", "en-GB")])).toEqual([]);
  });
});
