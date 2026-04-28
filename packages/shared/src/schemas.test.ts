import { describe, it, expect } from "vitest";
import {
  convertRequestMetaSchema,
  accentSchema,
  voiceSchema,
  accentCatalogSchema,
  historyEntrySchema,
} from "./schemas.js";

describe("convertRequestMetaSchema", () => {
  it("parses { voiceId: 'abc123' } → success", () => {
    const result = convertRequestMetaSchema.safeParse({ voiceId: "abc123" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.voiceId).toBe("abc123");
    }
  });

  it("parses { voiceId: 'abc', durationSeconds: 60 } → success", () => {
    const result = convertRequestMetaSchema.safeParse({
      voiceId: "abc",
      durationSeconds: 60,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.voiceId).toBe("abc");
      expect(result.data.durationSeconds).toBe(60);
    }
  });

  it("rejects { voiceId: '' } → fails", () => {
    const result = convertRequestMetaSchema.safeParse({ voiceId: "" });
    expect(result.success).toBe(false);
  });

  it("rejects { voiceId: 'x', durationSeconds: 999 } → fails (>300)", () => {
    const result = convertRequestMetaSchema.safeParse({
      voiceId: "x",
      durationSeconds: 999,
    });
    expect(result.success).toBe(false);
  });

  it("rejects {} → fails (missing voiceId)", () => {
    const result = convertRequestMetaSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe("accentSchema", () => {
  it("accepts 'british'", () => {
    const result = accentSchema.safeParse("british");
    expect(result.success).toBe(true);
  });

  it("accepts 'american'", () => {
    const result = accentSchema.safeParse("american");
    expect(result.success).toBe(true);
  });

  it("accepts 'australian'", () => {
    const result = accentSchema.safeParse("australian");
    expect(result.success).toBe(true);
  });

  it("accepts 'indian'", () => {
    const result = accentSchema.safeParse("indian");
    expect(result.success).toBe(true);
  });

  it("rejects 'german'", () => {
    const result = accentSchema.safeParse("german");
    expect(result.success).toBe(false);
  });
});

describe("voiceSchema", () => {
  it("accepts valid voice without previewUrl", () => {
    const result = voiceSchema.safeParse({
      voiceId: "voice123",
      name: "James",
      gender: "male",
    });
    expect(result.success).toBe(true);
  });

  it("accepts valid voice with valid previewUrl", () => {
    const result = voiceSchema.safeParse({
      voiceId: "voice123",
      name: "James",
      gender: "male",
      previewUrl: "https://example.com/preview.mp3",
    });
    expect(result.success).toBe(true);
  });

  it("rejects voice with invalid previewUrl", () => {
    const result = voiceSchema.safeParse({
      voiceId: "voice123",
      name: "James",
      gender: "male",
      previewUrl: "not-a-url",
    });
    expect(result.success).toBe(false);
  });
});

describe("accentCatalogSchema", () => {
  it("accepts catalog with exactly 4 accents", () => {
    const result = accentCatalogSchema.safeParse({
      accents: [
        {
          id: "british",
          label: "British",
          voices: [
            {
              voiceId: "v1",
              name: "James",
              gender: "male",
            },
          ],
        },
        {
          id: "american",
          label: "American",
          voices: [
            {
              voiceId: "v2",
              name: "John",
              gender: "male",
            },
          ],
        },
        {
          id: "australian",
          label: "Australian",
          voices: [
            {
              voiceId: "v3",
              name: "Jack",
              gender: "male",
            },
          ],
        },
        {
          id: "indian",
          label: "Indian",
          voices: [
            {
              voiceId: "v4",
              name: "Raj",
              gender: "male",
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects catalog with 3 accents", () => {
    const result = accentCatalogSchema.safeParse({
      accents: [
        {
          id: "british",
          label: "British",
          voices: [
            {
              voiceId: "v1",
              name: "James",
              gender: "male",
            },
          ],
        },
        {
          id: "american",
          label: "American",
          voices: [
            {
              voiceId: "v2",
              name: "John",
              gender: "male",
            },
          ],
        },
        {
          id: "australian",
          label: "Australian",
          voices: [
            {
              voiceId: "v3",
              name: "Jack",
              gender: "male",
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("historyEntrySchema", () => {
  it("accepts a fully-formed history entry", () => {
    const result = historyEntrySchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      timestamp: 1234567890,
      accent: "british",
      gender: "male",
      voiceId: "voice123",
      voiceName: "James",
      durationSeconds: 120,
      audioPath: "history/audio.mp3",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing id", () => {
    const result = historyEntrySchema.safeParse({
      timestamp: 1234567890,
      accent: "british",
      gender: "male",
      voiceId: "voice123",
      voiceName: "James",
      durationSeconds: 120,
      audioPath: "history/audio.mp3",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-uuid id", () => {
    const result = historyEntrySchema.safeParse({
      id: "not-a-uuid",
      timestamp: 1234567890,
      accent: "british",
      gender: "male",
      voiceId: "voice123",
      voiceName: "James",
      durationSeconds: 120,
      audioPath: "history/audio.mp3",
    });
    expect(result.success).toBe(false);
  });
});
