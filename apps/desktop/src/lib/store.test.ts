import { describe, it, expect, beforeEach } from "vitest";
import {
  useAppStore,
  selectVoiceForCurrentSelection,
  type RecordingResult,
  type ConvertedAudio,
} from "./store";
import type { AccentCatalog, HistoryEntry } from "@accent-ai/shared";

const INITIAL_STATE = useAppStore.getState();

beforeEach(() => {
  useAppStore.setState(INITIAL_STATE, true);
});

const makeCatalog = (): AccentCatalog => ({
  accents: [
    {
      id: "british",
      label: "British",
      voices: [
        { voiceId: "v-brit-f", name: "Charlotte", gender: "female" },
        { voiceId: "v-brit-m", name: "James", gender: "male" },
      ],
    },
    {
      id: "american",
      label: "American",
      voices: [
        { voiceId: "v-amer-f", name: "Aria", gender: "female" },
        { voiceId: "v-amer-m", name: "Ryan", gender: "male" },
      ],
    },
    {
      id: "australian",
      label: "Australian",
      voices: [
        { voiceId: "v-aus-f", name: "Matilda", gender: "female" },
        { voiceId: "v-aus-m", name: "William", gender: "male" },
      ],
    },
    {
      id: "indian",
      label: "Indian",
      voices: [
        { voiceId: "v-ind-f", name: "Priya", gender: "female" },
        { voiceId: "v-ind-m", name: "Arjun", gender: "male" },
      ],
    },
  ],
});

const makeRecording = (): RecordingResult => ({
  blob: new Blob(["audio"], { type: "audio/webm" }),
  mimeType: "audio/webm",
  durationSeconds: 10,
});

const makeConverted = (): ConvertedAudio => ({
  blob: new Blob(["mp3"], { type: "audio/mpeg" }),
  mimeType: "audio/mpeg",
  accent: "british",
  gender: "female",
  voiceId: "v-brit-f",
  voiceName: "Charlotte",
  sourceDurationSeconds: 10,
});

const makeHistoryEntry = (id: string): HistoryEntry => ({
  id,
  timestamp: Date.now(),
  accent: "british",
  gender: "female",
  voiceId: "v-brit-f",
  voiceName: "Charlotte",
  durationSeconds: 10,
  audioPath: `audio/${id}.mp3`,
});

describe("useAppStore — selection", () => {
  it("has default accent 'british'", () => {
    expect(useAppStore.getState().selectedAccent).toBe("british");
  });

  it("has default gender 'female'", () => {
    expect(useAppStore.getState().selectedGender).toBe("female");
  });

  it("setAccent updates selectedAccent", () => {
    useAppStore.getState().setAccent("american");
    expect(useAppStore.getState().selectedAccent).toBe("american");
  });

  it("setGender updates selectedGender", () => {
    useAppStore.getState().setGender("male");
    expect(useAppStore.getState().selectedGender).toBe("male");
  });
});

describe("useAppStore — recording", () => {
  it("setRecording stores the recording and clears converted", () => {
    const r = makeRecording();
    useAppStore.getState().setConverted(makeConverted());
    useAppStore.getState().setRecording(r);
    const state = useAppStore.getState();
    expect(state.recording).toBe(r);
    expect(state.converted).toBeNull();
    expect(state.conversionError).toBeNull();
  });

  it("setRecording(null) clears recording", () => {
    useAppStore.getState().setRecording(makeRecording());
    useAppStore.getState().setRecording(null);
    expect(useAppStore.getState().recording).toBeNull();
  });
});

describe("useAppStore — conversion", () => {
  it("setConverting(true) sets converting flag", () => {
    useAppStore.getState().setConverting(true);
    expect(useAppStore.getState().converting).toBe(true);
  });

  it("setConverted stores result and clears converting + error", () => {
    useAppStore.getState().setConverting(true);
    useAppStore.getState().setConversionError("oops");
    const c = makeConverted();
    useAppStore.getState().setConverted(c);
    const state = useAppStore.getState();
    expect(state.converted).toBe(c);
    expect(state.converting).toBe(false);
    expect(state.conversionError).toBeNull();
  });

  it("setConversionError stores error and clears converting", () => {
    useAppStore.getState().setConverting(true);
    useAppStore.getState().setConversionError("network error");
    const state = useAppStore.getState();
    expect(state.conversionError).toBe("network error");
    expect(state.converting).toBe(false);
  });
});

describe("useAppStore — catalog", () => {
  it("setCatalog stores catalog and sets status to ready", () => {
    const catalog = makeCatalog();
    useAppStore.getState().setCatalog(catalog);
    const state = useAppStore.getState();
    expect(state.catalog).toBe(catalog);
    expect(state.catalogStatus).toBe("ready");
    expect(state.catalogError).toBeUndefined();
  });

  it("setCatalogStatus sets status and optional error", () => {
    useAppStore.getState().setCatalogStatus("error", "fetch failed");
    const state = useAppStore.getState();
    expect(state.catalogStatus).toBe("error");
    expect(state.catalogError).toBe("fetch failed");
  });
});

describe("useAppStore — history", () => {
  it("pushHistory adds entry at front", () => {
    const h1 = makeHistoryEntry("h1");
    const h2 = makeHistoryEntry("h2");
    useAppStore.getState().pushHistory(h1);
    useAppStore.getState().pushHistory(h2);
    const { history } = useAppStore.getState();
    expect(history[0]).toBe(h2);
    expect(history[1]).toBe(h1);
  });

  it("pushHistory caps at 10 entries (newest first)", () => {
    for (let i = 0; i < 11; i++) {
      useAppStore.getState().pushHistory(makeHistoryEntry(`h${i}`));
    }
    const { history } = useAppStore.getState();
    expect(history).toHaveLength(10);
    expect(history[0].id).toBe("h10");
  });

  it("clearHistory empties the list", () => {
    useAppStore.getState().pushHistory(makeHistoryEntry("h1"));
    useAppStore.getState().clearHistory();
    expect(useAppStore.getState().history).toHaveLength(0);
  });

  it("setHistory replaces history and caps at 10", () => {
    const entries = Array.from({ length: 12 }, (_, i) =>
      makeHistoryEntry(`h${i}`)
    );
    useAppStore.getState().setHistory(entries);
    expect(useAppStore.getState().history).toHaveLength(10);
  });
});

describe("useAppStore — resetSession", () => {
  it("clears recording, converted, conversionError, converting but keeps selection", () => {
    useAppStore.getState().setAccent("australian");
    useAppStore.getState().setGender("male");
    useAppStore.getState().setRecording(makeRecording());
    useAppStore.getState().setConverted(makeConverted());
    useAppStore.getState().setConverting(true);
    useAppStore.getState().setConversionError("err");

    useAppStore.getState().resetSession();

    const state = useAppStore.getState();
    expect(state.recording).toBeNull();
    expect(state.converted).toBeNull();
    expect(state.conversionError).toBeNull();
    expect(state.converting).toBe(false);
    expect(state.selectedAccent).toBe("australian");
    expect(state.selectedGender).toBe("male");
  });
});

describe("selectVoiceForCurrentSelection", () => {
  it("returns null when no catalog", () => {
    const state = useAppStore.getState();
    expect(selectVoiceForCurrentSelection(state)).toBeNull();
  });

  it("returns the female british voice when accent=british, gender=female", () => {
    useAppStore.getState().setCatalog(makeCatalog());
    const state = useAppStore.getState();
    const voice = selectVoiceForCurrentSelection(state);
    expect(voice).not.toBeNull();
    expect(voice?.voiceId).toBe("v-brit-f");
    expect(voice?.name).toBe("Charlotte");
    expect(voice?.gender).toBe("female");
  });

  it("returns the male american voice when accent=american, gender=male", () => {
    useAppStore.getState().setCatalog(makeCatalog());
    useAppStore.getState().setAccent("american");
    useAppStore.getState().setGender("male");
    const state = useAppStore.getState();
    const voice = selectVoiceForCurrentSelection(state);
    expect(voice?.voiceId).toBe("v-amer-m");
    expect(voice?.name).toBe("Ryan");
  });

  it("returns first voice as fallback when gender not found", () => {
    const catalog: AccentCatalog = {
      accents: [
        {
          id: "british",
          label: "British",
          voices: [{ voiceId: "v-brit-f", name: "Charlotte", gender: "female" }],
        },
        {
          id: "american",
          label: "American",
          voices: [],
        },
        {
          id: "australian",
          label: "Australian",
          voices: [],
        },
        {
          id: "indian",
          label: "Indian",
          voices: [],
        },
      ],
    };
    useAppStore.getState().setCatalog(catalog);
    useAppStore.getState().setGender("male");
    const state = useAppStore.getState();
    const voice = selectVoiceForCurrentSelection(state);
    expect(voice?.voiceId).toBe("v-brit-f");
  });
});

describe("useAppStore — initial state shape", () => {
  it("starts with idle catalog status", () => {
    expect(useAppStore.getState().catalogStatus).toBe("idle");
  });

  it("starts with null catalog", () => {
    expect(useAppStore.getState().catalog).toBeNull();
  });

  it("starts with empty history", () => {
    expect(useAppStore.getState().history).toHaveLength(0);
  });
});
