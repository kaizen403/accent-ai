import { create } from "zustand";
import type {
  Accent,
  AccentCatalog,
  Gender,
  HistoryEntry,
  Voice,
} from "@accent-ai/shared";

export type RecordingResult = {
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
};

export type ConvertedAudio = {
  blob: Blob;
  mimeType: string; // typically "audio/mpeg"
  accent: Accent;
  gender: Gender;
  voiceId: string;
  voiceName: string;
  sourceDurationSeconds: number;
};

export interface AppState {
  // Catalog
  catalog: AccentCatalog | null;
  catalogStatus: "idle" | "loading" | "ready" | "error";
  catalogError?: string;
  setCatalog: (c: AccentCatalog) => void;
  setCatalogStatus: (s: AppState["catalogStatus"], err?: string) => void;

  // Selection
  selectedAccent: Accent;
  selectedGender: Gender;
  setAccent: (a: Accent) => void;
  setGender: (g: Gender) => void;

  // Recording
  recording: RecordingResult | null;
  setRecording: (r: RecordingResult | null) => void;

  // Conversion
  converting: boolean;
  setConverting: (v: boolean) => void;
  converted: ConvertedAudio | null;
  setConverted: (c: ConvertedAudio | null) => void;
  conversionError: string | null;
  setConversionError: (e: string | null) => void;

  // History (last 10)
  history: HistoryEntry[];
  pushHistory: (h: HistoryEntry) => void;
  setHistory: (h: HistoryEntry[]) => void;
  clearHistory: () => void;

  // Reset full session (used by "Record again" / sign-out)
  resetSession: () => void;
}

const HISTORY_LIMIT = 10;
const DEFAULT_ACCENT: Accent = "british";
const DEFAULT_GENDER: Gender = "female";

export const useAppStore = create<AppState>()((set) => ({
  catalog: null,
  catalogStatus: "idle",
  setCatalog: (c) =>
    set({ catalog: c, catalogStatus: "ready", catalogError: undefined }),
  setCatalogStatus: (s, err) => set({ catalogStatus: s, catalogError: err }),

  selectedAccent: DEFAULT_ACCENT,
  selectedGender: DEFAULT_GENDER,
  setAccent: (a) => set({ selectedAccent: a }),
  setGender: (g) => set({ selectedGender: g }),

  recording: null,
  setRecording: (r) => set({ recording: r, converted: null, conversionError: null }),

  converting: false,
  setConverting: (v) => set({ converting: v }),
  converted: null,
  setConverted: (c) => set({ converted: c, converting: false, conversionError: null }),
  conversionError: null,
  setConversionError: (e) => set({ conversionError: e, converting: false }),

  history: [],
  pushHistory: (h) =>
    set((s) => ({ history: [h, ...s.history].slice(0, HISTORY_LIMIT) })),
  setHistory: (h) => set({ history: h.slice(0, HISTORY_LIMIT) }),
  clearHistory: () => set({ history: [] }),

  resetSession: () =>
    set({
      recording: null,
      converted: null,
      conversionError: null,
      converting: false,
    }),
}));

// Pure selector — does NOT subscribe; for components use useAppStore(selectVoiceForCurrentSelection)
export function selectVoiceForCurrentSelection(state: AppState): Voice | null {
  if (!state.catalog) return null;
  const entry = state.catalog.accents.find((a) => a.id === state.selectedAccent);
  if (!entry) return null;
  return (
    entry.voices.find((v) => v.gender === state.selectedGender) ??
    entry.voices[0] ??
    null
  );
}

export const HISTORY_MAX = HISTORY_LIMIT;
