import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";

vi.mock("wavesurfer.js", () => {
  class FakeWaveSurfer {
    private listeners = new Map<string, Set<(...args: unknown[]) => void>>();
    on = vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event)!.add(cb);
      return () => this.listeners.get(event)!.delete(cb);
    });
    un = vi.fn();
    loadBlob = vi.fn(async () => {
      this._emit("ready");
    });
    load = vi.fn(async () => {
      this._emit("ready");
    });
    play = vi.fn(() => {
      this._isPlaying = true;
      this._emit("play");
    });
    pause = vi.fn(() => {
      this._isPlaying = false;
      this._emit("pause");
    });
    playPause = vi.fn(function (this: FakeWaveSurfer) {
      if (this._isPlaying) {
        this.pause();
      } else {
        this.play();
      }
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
      create: vi.fn((opts: unknown) => {
        void opts;
        const inst = new FakeWaveSurfer();
        (FakeWaveSurfer as unknown as { lastInstance: FakeWaveSurfer }).lastInstance = inst;
        return inst;
      }),
    },
    __getLastInstance: () =>
      (FakeWaveSurfer as unknown as { lastInstance: FakeWaveSurfer }).lastInstance,
  };
});

import { Player } from "./player";
import WaveSurfer from "wavesurfer.js";

function getLastInstance() {
  const mod = WaveSurfer as unknown as { create: ReturnType<typeof vi.fn> };
  const calls = mod.create.mock.results;
  return calls[calls.length - 1]?.value as ReturnType<typeof WaveSurfer.create> & {
    _emit: (e: string) => void;
    play: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    playPause: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
    loadBlob: ReturnType<typeof vi.fn>;
    load: ReturnType<typeof vi.fn>;
  };
}

const audioBlob = new Blob(["audio"], { type: "audio/mpeg" });

describe("Player", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders without crashing given an audio Blob", () => {
    render(<Player audio={audioBlob} />);
    expect(screen.getByTestId("waveform")).toBeInTheDocument();
  });

  it("renders without crashing given an audio src URL", () => {
    render(<Player audio="https://example.com/audio.mp3" />);
    expect(screen.getByTestId("waveform")).toBeInTheDocument();
  });

  it("renders a play button initially showing Play icon (aria-label='Play')", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });
    const btn = screen.getByRole("button", { name: /play/i });
    expect(btn).toBeInTheDocument();
  });

  it("click play → instance play() called; button shows Pause", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });

    const ws = getLastInstance();
    await act(async () => {
      ws._emit("ready");
    });

    const btn = screen.getByRole("button", { name: /play/i });
    await act(async () => {
      fireEvent.click(btn);
    });

    expect(ws.playPause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /pause/i })).toBeInTheDocument();
  });

  it("click pause after playing → instance pause() called; button shows Play", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });

    const ws = getLastInstance();
    await act(async () => {
      ws._emit("ready");
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /play/i }));
    });

    expect(screen.getByRole("button", { name: /pause/i })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /pause/i }));
    });

    expect(ws.playPause).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: /play/i })).toBeInTheDocument();
  });

  it("shows duration label '0:30' after ready event fires", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });

    const ws = getLastInstance();
    await act(async () => {
      ws._emit("ready");
    });

    expect(screen.getByText(/0:30/)).toBeInTheDocument();
  });

  it("shows current time '0:00' at start", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });

    const ws = getLastInstance();
    await act(async () => {
      ws._emit("ready");
    });

    expect(screen.getByText(/0:00/)).toBeInTheDocument();
  });

  it("play/pause button has accessible aria-label", async () => {
    await act(async () => {
      render(<Player audio={audioBlob} />);
    });

    const btn = screen.getByRole("button", { name: /play|pause/i });
    expect(btn).toHaveAttribute("aria-label");
  });
});
