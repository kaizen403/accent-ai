import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { useAppStore } from "@/lib/store";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  Toaster: () => null,
}));

vi.mock("@/lib/api", () => ({
  fetchVoiceCatalog: vi.fn().mockResolvedValue({
    accents: [
      {
        id: "british",
        label: "British",
        voices: [
          { voiceId: "v1", name: "Charlotte", gender: "female", previewUrl: "" },
        ],
      },
    ],
  }),
  convertAudio: vi.fn(),
}));

vi.mock("wavesurfer.js", () => ({
  default: {
    create: vi.fn(() => ({
      on: vi.fn(),
      loadBlob: vi.fn(),
      load: vi.fn(),
      destroy: vi.fn(),
      getDuration: vi.fn(() => 0),
      getCurrentTime: vi.fn(() => 0),
      playPause: vi.fn(),
    })),
  },
}));

import { installAudioMocks } from "@/test/mocks/audio";
import Home from "./page";

describe("Home page", () => {
  beforeEach(() => {
    installAudioMocks();
    useAppStore.setState({
      catalog: null,
      catalogStatus: "idle",
      recording: null,
      converting: false,
      converted: null,
      conversionError: null,
    });
    vi.clearAllMocks();
  });

  it("renders the page without crashing", async () => {
    await act(async () => {
      render(<Home />);
    });
    // Wordmark moved to TitleBar (layout-level), so we just verify page renders
    expect(screen.getByRole("button", { name: /start recording/i })).toBeInTheDocument();
  });

  it("renders the Recorder component (start recording button)", async () => {
    await act(async () => {
      render(<Home />);
    });
    expect(screen.getByRole("button", { name: /start recording/i })).toBeInTheDocument();
  });
});
