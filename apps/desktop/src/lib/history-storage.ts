import type { HistoryEntry } from "@accent-ai/shared";

const META_KEY = "accent-ai:history:v1";
const HISTORY_MAX = 10;
const FALLBACK_BLOB_PREFIX = "accent-ai:blob:v1:";

function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export interface SavedHistoryEntry extends HistoryEntry {}

interface PersistedMeta {
  version: 1;
  entries: SavedHistoryEntry[];
}

function loadMeta(): SavedHistoryEntry[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PersistedMeta;
    return Array.isArray(parsed?.entries) ? parsed.entries : [];
  } catch {
    return [];
  }
}

function saveMeta(entries: SavedHistoryEntry[]) {
  if (typeof localStorage === "undefined") return;
  const data: PersistedMeta = { version: 1, entries: entries.slice(0, HISTORY_MAX) };
  localStorage.setItem(META_KEY, JSON.stringify(data));
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const b64 = result.split(",")[1] ?? result;
      resolve(b64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(new Uint8Array(reader.result as ArrayBuffer));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

async function writeBlob(filename: string, blob: Blob): Promise<string> {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const bytes = await blobToUint8Array(blob);
    return invoke<string>("save_audio_to_file", { bytes: Array.from(bytes), filename });
  }
  const b64 = await blobToBase64(blob);
  localStorage.setItem(FALLBACK_BLOB_PREFIX + filename, b64);
  return `localStorage:${filename}`;
}

async function readBlob(filename: string, mimeType: string): Promise<Blob | null> {
  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const bytes = await invoke<number[]>("read_audio_from_file", { filename });
      return new Blob([new Uint8Array(bytes)], { type: mimeType });
    } catch {
      return null;
    }
  }
  const b64 = localStorage.getItem(FALLBACK_BLOB_PREFIX + filename);
  if (!b64) return null;
  try {
    const binary = atob(b64);
    const buf = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
    return new Blob([buf], { type: mimeType });
  } catch {
    return null;
  }
}

async function deleteBlob(filename: string): Promise<void> {
  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("delete_audio_file", { filename });
    } catch (_) {
      return;
    }
    return;
  }
  localStorage.removeItem(FALLBACK_BLOB_PREFIX + filename);
}

export interface AddHistoryInput {
  accent: HistoryEntry["accent"];
  gender: HistoryEntry["gender"];
  voiceId: string;
  voiceName: string;
  durationSeconds: number;
  audioBlob: Blob;
  audioMimeType: string;
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + "-" + Date.now().toString(36);
}

export async function addHistoryEntry(
  input: AddHistoryInput
): Promise<{ entry: SavedHistoryEntry; entries: SavedHistoryEntry[] }> {
  const id = generateId();
  const ext =
    input.audioMimeType.includes("mpeg") || input.audioMimeType.includes("mp3")
      ? "mp3"
      : "webm";
  const filename = `${id}.${ext}`;
  await writeBlob(filename, input.audioBlob);
  const entry: SavedHistoryEntry = {
    id,
    timestamp: Date.now(),
    accent: input.accent,
    gender: input.gender,
    voiceId: input.voiceId,
    voiceName: input.voiceName,
    durationSeconds: input.durationSeconds,
    audioPath: filename,
  };
  const existing = loadMeta();
  const next = [entry, ...existing];
  const evicted = next.slice(HISTORY_MAX);
  const kept = next.slice(0, HISTORY_MAX);
  saveMeta(kept);
  await Promise.all(evicted.map((e) => deleteBlob(e.audioPath)));
  return { entry, entries: kept };
}

export async function loadHistory(): Promise<SavedHistoryEntry[]> {
  return loadMeta();
}

export async function loadHistoryAudio(
  entry: SavedHistoryEntry,
  mimeType = "audio/mpeg"
): Promise<Blob | null> {
  return readBlob(entry.audioPath, mimeType);
}

export async function clearHistory(): Promise<void> {
  const entries = loadMeta();
  saveMeta([]);
  await Promise.all(entries.map((e) => deleteBlob(e.audioPath)));
}

export const HISTORY_MAX_ENTRIES = HISTORY_MAX;
