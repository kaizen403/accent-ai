import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import React from "react";
import { RateLimitError } from "@accent-ai/shared";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
  Toaster: () => null,
}));

vi.mock("@/lib/api", () => ({
  fetchVoiceCatalog: vi.fn(),
  convertAudio: vi.fn(),
}));

vi.mock("@/lib/history-storage", () => ({
  loadHistory: vi.fn(async () => []),
  addHistoryEntry: vi.fn(async (input: Record<string, unknown>) => ({
    entry: {
      id: "stub",
      timestamp: Date.now(),
      accent: input.accent,
      gender: input.gender,
      voiceId: input.voiceId,
      voiceName: input.voiceName,
      durationSeconds: input.durationSeconds,
      audioPath: "stub.mp3",
    },
    entries: [],
  })),
  loadHistoryAudio: vi.fn(async () => new Blob([new Uint8Array([1, 2, 3])], { type: "audio/mpeg" })),
  clearHistory: vi.fn(async () => {}),
  HISTORY_MAX_ENTRIES: 10,
}));

vi.mock("wavesurfer.js", () => {
  class FakeWaveSurfer {
    private listeners = new Map<string, Set<(...args: unknown[]) => void>>();
    on = vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event)!.add(cb);
      return () => this.listeners.get(event)!.delete(cb);
    });
    un = vi.fn();
    loadBlob = vi.fn(async () => { this._emit("ready"); });
    load = vi.fn(async () => { this._emit("ready"); });
    play = vi.fn(() => { this._isPlaying = true; this._emit("play"); });
    pause = vi.fn(() => { this._isPlaying = false; this._emit("pause"); });
    playPause = vi.fn(function (this: FakeWaveSurfer) {
      if (this._isPlaying) { this.pause(); } else { this.play(); }
    });
    isPlaying = vi.fn(() => this._isPlaying);
    getDuration = vi.fn(() => 30);
    getCurrentTime = vi.fn(() => 0);
    seekTo = vi.fn();
    destroy = vi.fn();
    setVolume = vi.fn();
    private _isPlaying = false;
    _emit(event: string) {
      this.listeners.get(event)?.forEach((cb) => cb());
    }
  }
  return {
    default: {
      create: vi.fn(() => new FakeWaveSurfer()),
    },
  };
});

import { installAudioMocks } from "@/test/mocks/audio";
import { useAppStore } from "@/lib/store";
import { fetchVoiceCatalog, convertAudio } from "@/lib/api";
import { toast } from "sonner";
import { loadHistory, loadHistoryAudio, clearHistory as clearHistoryStorage } from "@/lib/history-storage";

const mockFetchVoiceCatalog = fetchVoiceCatalog as ReturnType<typeof vi.fn>;
const mockConvertAudio = convertAudio as ReturnType<typeof vi.fn>;
const mockToastSuccess = toast.success as ReturnType<typeof vi.fn>;
const mockToastError = toast.error as ReturnType<typeof vi.fn>;
const mockLoadHistory = loadHistory as ReturnType<typeof vi.fn>;
const mockLoadHistoryAudio = loadHistoryAudio as ReturnType<typeof vi.fn>;
const mockClearHistoryStorage = clearHistoryStorage as ReturnType<typeof vi.fn>;

const MOCK_CATALOG = {
  accents: [
    {
      id: "british" as const,
      label: "British",
      voices: [
        { voiceId: "voice-brit-f", name: "Charlotte", gender: "female" as const, previewUrl: "" },
        { voiceId: "voice-brit-m", name: "James", gender: "male" as const, previewUrl: "" },
      ],
    },
    {
      id: "american" as const,
      label: "American",
      voices: [
        { voiceId: "voice-us-f", name: "Matilda", gender: "female" as const, previewUrl: "" },
        { voiceId: "voice-us-m", name: "Ryan", gender: "male" as const, previewUrl: "" },
      ],
    },
    {
      id: "australian" as const,
      label: "Australian",
      voices: [
        { voiceId: "voice-au-f", name: "Nicole", gender: "female" as const, previewUrl: "" },
        { voiceId: "voice-au-m", name: "William", gender: "male" as const, previewUrl: "" },
      ],
    },
    {
      id: "indian" as const,
      label: "Indian",
      voices: [
        { voiceId: "voice-in-f", name: "Priya", gender: "female" as const, previewUrl: "" },
        { voiceId: "voice-in-m", name: "Arjun", gender: "male" as const, previewUrl: "" },
      ],
    },
  ],
};

const MOCK_RECORDING = {
  blob: new Blob(["audio"], { type: "audio/webm" }),
  mimeType: "audio/webm",
  durationSeconds: 60,
};

const MOCK_CONVERTED_BLOB = new Blob(["mp3"], { type: "audio/mpeg" });

function resetStore() {
  useAppStore.setState({
    catalog: null,
    catalogStatus: "idle",
    catalogError: undefined,
    recording: null,
    converting: false,
    converted: null,
    conversionError: null,
    selectedAccent: "british",
    selectedGender: "female",
    history: [],
  });
}

describe("Home page integration", () => {
  beforeEach(() => {
    installAudioMocks();
    resetStore();
    vi.clearAllMocks();
    mockFetchVoiceCatalog.mockResolvedValue(MOCK_CATALOG);
    mockConvertAudio.mockResolvedValue({ blob: MOCK_CONVERTED_BLOB, mimeType: "audio/mpeg" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls fetchVoiceCatalog on mount and populates catalog in store", async () => {
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(mockFetchVoiceCatalog).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(useAppStore.getState().catalog).toEqual(MOCK_CATALOG);
    });
  });

  it("shows accent picker with voice name after catalog loads", async () => {
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByTestId("accent-picker")).toBeInTheDocument();
    });
  });

  it("shows catalog error state with retry button when fetch fails", async () => {
    mockFetchVoiceCatalog.mockRejectedValue(new Error("Network error"));
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    });
  });

  it("retry button calls fetchVoiceCatalog again", async () => {
    mockFetchVoiceCatalog.mockRejectedValueOnce(new Error("Network error"));
    mockFetchVoiceCatalog.mockResolvedValueOnce(MOCK_CATALOG);
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    });
    await waitFor(() => {
      expect(mockFetchVoiceCatalog).toHaveBeenCalledTimes(2);
    });
  });

  it("initial state shows Recorder and accent picker (state A)", async () => {
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /start recording/i })).toBeInTheDocument();
    });
    expect(screen.getByTestId("accent-picker")).toBeInTheDocument();
  });

  it("shows original player and Convert button when recording is set (state C)", async () => {
    useAppStore.setState({ recording: MOCK_RECORDING });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /convert/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/your recording/i)).toBeInTheDocument();
  });

  it("shows cost estimate of 1,000 characters for 60s recording", async () => {
    useAppStore.setState({ recording: MOCK_RECORDING });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByText(/1,000/)).toBeInTheDocument();
    });
  });

  it("shows cost estimate of 500 characters for 30s recording", async () => {
    useAppStore.setState({
      recording: { ...MOCK_RECORDING, durationSeconds: 30 },
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByText(/500/)).toBeInTheDocument();
    });
  });

  it("clicking Convert calls convertAudio with correct voiceId and audio", async () => {
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      selectedAccent: "british",
      selectedGender: "female",
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const convertBtn = await screen.findByRole("button", { name: /convert/i });
    await act(async () => {
      fireEvent.click(convertBtn);
    });
    await waitFor(() => {
      expect(mockConvertAudio).toHaveBeenCalledWith(
        expect.objectContaining({
          voiceId: "voice-brit-f",
          audio: MOCK_RECORDING.blob,
          durationSeconds: 60,
        })
      );
    });
  });

  it("successful conversion shows side-by-side players (state D)", async () => {
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      selectedAccent: "british",
      selectedGender: "female",
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const convertBtn = await screen.findByRole("button", { name: /convert/i });
    await act(async () => {
      fireEvent.click(convertBtn);
    });
    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("Conversion complete");
    });
    await waitFor(() => {
      expect(screen.getByText(/converted/i)).toBeInTheDocument();
    });
  });

  it("failed conversion with RateLimitError shows toast.error", async () => {
    mockConvertAudio.mockRejectedValue(new RateLimitError(12));
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      selectedAccent: "british",
      selectedGender: "female",
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const convertBtn = await screen.findByRole("button", { name: /convert/i });
    await act(async () => {
      fireEvent.click(convertBtn);
    });
    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringContaining("12")
      );
    });
  });

  it("Try another accent button clears converted but keeps recording", async () => {
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      converted: {
        blob: MOCK_CONVERTED_BLOB,
        mimeType: "audio/mpeg",
        accent: "british",
        gender: "female",
        voiceId: "voice-brit-f",
        voiceName: "Charlotte",
        sourceDurationSeconds: 60,
      },
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const tryAnotherBtn = await screen.findByRole("button", { name: /try another/i });
    await act(async () => {
      fireEvent.click(tryAnotherBtn);
    });
    await waitFor(() => {
      expect(useAppStore.getState().converted).toBeNull();
      expect(useAppStore.getState().recording).not.toBeNull();
    });
  });

  it("Record again button calls resetSession", async () => {
    const resetSession = vi.spyOn(useAppStore.getState(), "resetSession");
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      converted: {
        blob: MOCK_CONVERTED_BLOB,
        mimeType: "audio/mpeg",
        accent: "british",
        gender: "female",
        voiceId: "voice-brit-f",
        voiceName: "Charlotte",
        sourceDurationSeconds: 60,
      },
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const recordAgainBtn = await screen.findByRole("button", { name: /record again/i });
    await act(async () => {
      fireEvent.click(recordAgainBtn);
    });
    await waitFor(() => {
      expect(useAppStore.getState().recording).toBeNull();
      expect(useAppStore.getState().converted).toBeNull();
    });
    resetSession.mockRestore();
  });

  it("after successful conversion, history sidebar shows 1 entry", async () => {
    useAppStore.setState({
      recording: MOCK_RECORDING,
      catalog: MOCK_CATALOG,
      selectedAccent: "british",
      selectedGender: "female",
    });
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const convertBtn = await screen.findByRole("button", { name: /convert/i });
    await act(async () => {
      fireEvent.click(convertBtn);
    });
    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith("Conversion complete");
    });
    await waitFor(() => {
      expect(useAppStore.getState().history).toHaveLength(1);
    });
  });

  it("clicking a history entry calls loadHistoryAudio and shows converted player", async () => {
    const stubEntry = {
      id: "stub",
      timestamp: Date.now(),
      accent: "british" as const,
      gender: "female" as const,
      voiceId: "voice-brit-f",
      voiceName: "Charlotte",
      durationSeconds: 30,
      audioPath: "stub.mp3",
    };
    mockLoadHistory.mockResolvedValueOnce([stubEntry]);
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(useAppStore.getState().history).toHaveLength(1);
    });
    await act(async () => {
      useAppStore.setState({ history: [stubEntry] });
    });
    const sidebar = screen.getByRole("complementary", { name: /conversion history/i });
    const entryBtn = sidebar.querySelector("li button");
    expect(entryBtn).not.toBeNull();
    await act(async () => {
      fireEvent.click(entryBtn!);
    });
    await waitFor(() => {
      expect(mockLoadHistoryAudio).toHaveBeenCalledWith(stubEntry);
    });
    await waitFor(() => {
      expect(useAppStore.getState().converted).not.toBeNull();
    });
  });

  it("clicking Clear history calls clearHistory storage and empties store", async () => {
    const stubEntry = {
      id: "stub",
      timestamp: Date.now(),
      accent: "british" as const,
      gender: "female" as const,
      voiceId: "voice-brit-f",
      voiceName: "Charlotte",
      durationSeconds: 30,
      audioPath: "stub.mp3",
    };
    mockLoadHistory.mockResolvedValueOnce([stubEntry]);
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(useAppStore.getState().history).toHaveLength(1);
    });
    const clearBtn = await screen.findByRole("button", { name: /clear history/i });
    await act(async () => {
      fireEvent.click(clearBtn);
    });
    await waitFor(() => {
      expect(mockClearHistoryStorage).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(useAppStore.getState().history).toHaveLength(0);
    });
    expect(mockToastSuccess).toHaveBeenCalledWith("History cleared");
  });

  it("pressing Space when idle dispatches accent-ai:toggle-record event", async () => {
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const listener = vi.fn();
    document.addEventListener("accent-ai:toggle-record", listener);
    await act(async () => {
      fireEvent.keyDown(window, { code: "Space" });
    });
    expect(listener).toHaveBeenCalledTimes(1);
    document.removeEventListener("accent-ai:toggle-record", listener);
  });

  it("pressing Space when focused on an input does NOT dispatch toggle event", async () => {
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();
    const listener = vi.fn();
    document.addEventListener("accent-ai:toggle-record", listener);
    await act(async () => {
      fireEvent.keyDown(input, { code: "Space" });
    });
    expect(listener).not.toHaveBeenCalled();
    document.removeEventListener("accent-ai:toggle-record", listener);
    document.body.removeChild(input);
  });

  it("catalog loading status renders skeleton placeholder", async () => {
    mockFetchVoiceCatalog.mockImplementation(
      () => new Promise(() => {})
    );
    const { default: Home } = await import("./page");
    await act(async () => {
      render(<Home />);
    });
    await waitFor(() => {
      expect(screen.getByTestId("catalog-skeleton")).toBeInTheDocument();
    });
    expect(screen.getByTestId("catalog-skeleton")).toHaveAttribute("aria-busy", "true");
  });
});
