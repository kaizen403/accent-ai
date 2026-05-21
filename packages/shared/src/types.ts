// Accent identifiers — locked to v1 set
export type Accent = "british" | "american" | "australian" | "indian" | "german";
export const ACCENTS = ["british", "american", "australian", "indian", "german"] as const;
export const ACCENT_LABELS: Record<Accent, string> = {
  british: "British",
  american: "American",
  australian: "Australian",
  indian: "Indian",
  german: "German",
};

export type Gender = "male" | "female";

export interface Voice {
  voiceId: string;
  name: string;
  gender: Gender;
  previewUrl?: string;
}

export interface AccentEntry {
  id: Accent;
  label: string;
  voices: Voice[];
}

export interface AccentCatalog {
  accents: AccentEntry[];
}

// Recording / conversion contracts
export interface ConvertRequestMeta {
  voiceId: string;
  // duration in seconds, used for cost estimate display
  durationSeconds?: number;
}

export interface HistoryEntry {
  id: string; // uuid
  timestamp: number; // Date.now()
  accent: Accent;
  gender: Gender;
  voiceId: string;
  voiceName: string;
  durationSeconds: number;
  // path to saved audio in Tauri AppData (relative)
  audioPath: string;
}

// Constants used by both api and desktop
export const MAX_RECORDING_SECONDS = 300; // 5 minutes
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/ogg",
] as const;
export type AllowedAudioMime = typeof ALLOWED_AUDIO_MIME_TYPES[number];
