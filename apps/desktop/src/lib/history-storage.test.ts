import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  addHistoryEntry,
  loadHistory,
  loadHistoryAudio,
  clearHistory,
  HISTORY_MAX_ENTRIES,
  type AddHistoryInput,
} from "./history-storage";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

function fakeBlob(bytes = Uint8Array.of(1, 2, 3), type = "audio/mpeg"): Blob {
  return new Blob([bytes], { type });
}

function fakeInput(overrides: Partial<AddHistoryInput> = {}): AddHistoryInput {
  return {
    accent: "british",
    gender: "female",
    voiceId: "voice-brit-f",
    voiceName: "Charlotte",
    durationSeconds: 30,
    audioBlob: fakeBlob(),
    audioMimeType: "audio/mpeg",
    ...overrides,
  };
}

function readBlobAsUint8Array(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe("history-storage (browser fallback)", () => {
  it("loadHistory returns empty array initially", async () => {
    const entries = await loadHistory();
    expect(entries).toEqual([]);
  });

  it("addHistoryEntry returns the entry and an array of 1", async () => {
    const { entry, entries } = await addHistoryEntry(fakeInput());
    expect(entry.accent).toBe("british");
    expect(entry.voiceName).toBe("Charlotte");
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual(entry);
  });

  it("loadHistory returns the entry after addHistoryEntry", async () => {
    const { entry } = await addHistoryEntry(fakeInput());
    const loaded = await loadHistory();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(entry.id);
  });

  it("adding 11 entries keeps only 10, newest first", async () => {
    for (let i = 0; i < 11; i++) {
      await addHistoryEntry(fakeInput({ voiceName: `Voice${i}` }));
    }
    const loaded = await loadHistory();
    expect(loaded).toHaveLength(HISTORY_MAX_ENTRIES);
    expect(loaded[0].voiceName).toBe("Voice10");
    expect(loaded[9].voiceName).toBe("Voice1");
  });

  it("evicted entry blob is no longer retrievable after overflow", async () => {
    const firstResult = await addHistoryEntry(fakeInput({ voiceName: "First" }));
    const firstEntry = firstResult.entry;

    for (let i = 0; i < HISTORY_MAX_ENTRIES; i++) {
      await addHistoryEntry(fakeInput({ voiceName: `Filler${i}` }));
    }

    const blob = await loadHistoryAudio(firstEntry);
    expect(blob).toBeNull();
  });

  it("loadHistoryAudio returns a Blob with matching bytes", async () => {
    const originalBytes = Uint8Array.of(10, 20, 30, 40);
    const { entry } = await addHistoryEntry(
      fakeInput({ audioBlob: fakeBlob(originalBytes) })
    );
    const blob = await loadHistoryAudio(entry);
    expect(blob).not.toBeNull();
    const readBack = await readBlobAsUint8Array(blob!);
    expect(readBack).toEqual(originalBytes);
  });

  it("loadHistoryAudio returns null for unknown entry", async () => {
    const fakeEntry = {
      id: "nonexistent",
      timestamp: Date.now(),
      accent: "american" as const,
      gender: "male" as const,
      voiceId: "v1",
      voiceName: "Unknown",
      durationSeconds: 10,
      audioPath: "nonexistent.mp3",
    };
    const blob = await loadHistoryAudio(fakeEntry);
    expect(blob).toBeNull();
  });

  it("clearHistory empties metadata and removes all blobs", async () => {
    await addHistoryEntry(fakeInput());
    await addHistoryEntry(fakeInput({ voiceName: "Second" }));
    await clearHistory();
    const loaded = await loadHistory();
    expect(loaded).toHaveLength(0);
    const blobKeys = Object.keys(localStorage).filter((k) =>
      k.startsWith("accent-ai:blob:")
    );
    expect(blobKeys).toHaveLength(0);
  });

  it("entries persist across fresh loadHistory calls (simulates restart)", async () => {
    const r1 = await addHistoryEntry(fakeInput({ voiceName: "A" }));
    const r2 = await addHistoryEntry(fakeInput({ voiceName: "B" }));
    const r3 = await addHistoryEntry(fakeInput({ voiceName: "C" }));

    const loaded = await loadHistory();
    expect(loaded).toHaveLength(3);
    const ids = loaded.map((e) => e.id);
    expect(ids).toContain(r1.entry.id);
    expect(ids).toContain(r2.entry.id);
    expect(ids).toContain(r3.entry.id);
  });

  it("audioPath has .mp3 extension for audio/mpeg", async () => {
    const { entry } = await addHistoryEntry(
      fakeInput({ audioMimeType: "audio/mpeg" })
    );
    expect(entry.audioPath).toMatch(/\.mp3$/);
  });

  it("audioPath has .mp3 extension for audio/mp3", async () => {
    const { entry } = await addHistoryEntry(
      fakeInput({ audioMimeType: "audio/mp3" })
    );
    expect(entry.audioPath).toMatch(/\.mp3$/);
  });

  it("audioPath has .webm extension for non-mpeg types", async () => {
    const { entry } = await addHistoryEntry(
      fakeInput({ audioMimeType: "audio/webm", audioBlob: fakeBlob(Uint8Array.of(1), "audio/webm") })
    );
    expect(entry.audioPath).toMatch(/\.webm$/);
  });
});
