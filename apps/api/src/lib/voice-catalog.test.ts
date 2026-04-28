import { describe, it, expect } from "vitest";
import { ACCENT_CATALOG, ALLOWED_VOICE_IDS, isVoiceIdAllowed, getVoicesForAccent, findVoiceById } from "./voice-catalog.js";
import type { AccentCatalog } from "@accent-ai/shared";

describe("voice-catalog", () => {
  describe("ACCENT_CATALOG structure", () => {
    it("has exactly 4 accents", () => {
      expect(ACCENT_CATALOG.accents).toHaveLength(4);
    });

    it("each accent has exactly 2 voices", () => {
      for (const entry of ACCENT_CATALOG.accents) {
        expect(entry.voices).toHaveLength(2);
      }
    });

    it("each accent has 1 male and 1 female voice", () => {
      for (const entry of ACCENT_CATALOG.accents) {
        const genders = entry.voices.map((v) => v.gender);
        expect(genders).toContain("male");
        expect(genders).toContain("female");
      }
    });
  });

  describe("getVoicesForAccent", () => {
    it("returns 2 voices for british", () => {
      const voices = getVoicesForAccent("british");
      expect(voices).toHaveLength(2);
    });

    it("returns 1 male and 1 female for british", () => {
      const voices = getVoicesForAccent("british");
      const genders = voices.map((v) => v.gender);
      expect(genders).toContain("male");
      expect(genders).toContain("female");
    });

    it("returns 2 voices for american", () => {
      const voices = getVoicesForAccent("american");
      expect(voices).toHaveLength(2);
    });

    it("returns 2 voices for australian", () => {
      const voices = getVoicesForAccent("australian");
      expect(voices).toHaveLength(2);
    });

    it("returns 2 voices for indian", () => {
      const voices = getVoicesForAccent("indian");
      expect(voices).toHaveLength(2);
    });
  });

  describe("isVoiceIdAllowed", () => {
    it("returns false for non-existent voice ID", () => {
      expect(isVoiceIdAllowed("not-real")).toBe(false);
    });

    it("returns false for undefined", () => {
      expect(isVoiceIdAllowed(undefined)).toBe(false);
    });

    it("returns false for null", () => {
      expect(isVoiceIdAllowed(null)).toBe(false);
    });

    it("returns false for empty string", () => {
      expect(isVoiceIdAllowed("")).toBe(false);
    });

    it("returns true for valid catalog voice ID", () => {
      const firstVoiceId = ACCENT_CATALOG.accents[0]!.voices[0]!.voiceId;
      expect(isVoiceIdAllowed(firstVoiceId)).toBe(true);
    });
  });

  describe("findVoiceById", () => {
    it("returns voice and accent for valid ID", () => {
      const britishMale = ACCENT_CATALOG.accents.find((a) => a.id === "british")!.voices.find((v) => v.gender === "male")!;
      const result = findVoiceById(britishMale.voiceId);
      expect(result).not.toBeNull();
      expect(result?.voice.voiceId).toBe(britishMale.voiceId);
      expect(result?.accent).toBe("british");
    });

    it("returns null for non-existent ID", () => {
      expect(findVoiceById("not-real")).toBeNull();
    });
  });

  describe("ALLOWED_VOICE_IDS", () => {
    it("has exactly 8 voice IDs", () => {
      expect(ALLOWED_VOICE_IDS.size).toBe(8);
    });

    it("contains all catalog voice IDs", () => {
      for (const entry of ACCENT_CATALOG.accents) {
        for (const voice of entry.voices) {
          expect(ALLOWED_VOICE_IDS.has(voice.voiceId)).toBe(true);
        }
      }
    });
  });
});
