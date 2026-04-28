import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { formatDuration, AudioRecorder } from "./recorder";
import type { RecorderState } from "./recorder";

// ---------------------------------------------------------------------------
// Minimal Web API mocks — only what the state machine touches
// ---------------------------------------------------------------------------

/** Tracks the last created MockMediaRecorder instance */
let lastRecorder: MockMediaRecorder | null = null;

class MockMediaRecorder {
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;

  constructor(_stream: MediaStream, _opts?: MediaRecorderOptions) {
    lastRecorder = this;
  }

  start(_timeslice?: number) {
    this.state = "recording";
    // Emit a data chunk immediately so chunks array is non-empty
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(["audio"], { type: "audio/webm" }) });
    }, 0);
  }

  stop() {
    this.state = "inactive";
    setTimeout(() => {
      this.onstop?.();
    }, 0);
  }

  static isTypeSupported(_mime: string) {
    return true;
  }
}

// Install mocks on globalThis
function installAudioMocks() {
  // MediaRecorder
  (globalThis as Record<string, unknown>).MediaRecorder = MockMediaRecorder;

  // getUserMedia
  const mockStream = {
    getTracks: () => [{ stop: vi.fn() }],
  } as unknown as MediaStream;

  Object.defineProperty(globalThis, "navigator", {
    value: {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
    },
    writable: true,
    configurable: true,
  });

  // AudioContext — not needed for state tests (no onLevelChange passed)
  // requestAnimationFrame / cancelAnimationFrame stubs
  (globalThis as Record<string, unknown>).requestAnimationFrame = vi.fn(
    (cb: FrameRequestCallback) => {
      setTimeout(() => cb(0), 16);
      return 1;
    }
  );
  (globalThis as Record<string, unknown>).cancelAnimationFrame = vi.fn();
}

// ---------------------------------------------------------------------------
// formatDuration
// ---------------------------------------------------------------------------

describe("formatDuration", () => {
  it('formats 0 as "00:00"', () => {
    expect(formatDuration(0)).toBe("00:00");
  });

  it('formats 5 as "00:05"', () => {
    expect(formatDuration(5)).toBe("00:05");
  });

  it('formats 65 as "01:05"', () => {
    expect(formatDuration(65)).toBe("01:05");
  });

  it('formats 300 as "05:00"', () => {
    expect(formatDuration(300)).toBe("05:00");
  });

  it("clamps negative values to 00:00", () => {
    expect(formatDuration(-5)).toBe("00:00");
  });
});

// ---------------------------------------------------------------------------
// AudioRecorder state machine
// ---------------------------------------------------------------------------

describe("AudioRecorder", () => {
  beforeEach(() => {
    installAudioMocks();
    lastRecorder = null;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("starts in idle state", () => {
    const recorder = new AudioRecorder({ events: { onStateChange: vi.fn() } });
    expect(recorder.getState()).toEqual({ status: "idle", durationSeconds: 0 });
  });

  it("transitions to recording after start()", async () => {
    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({ events: { onStateChange } });

    await recorder.start();

    const states: RecorderState[] = onStateChange.mock.calls.map(
      (c) => c[0] as RecorderState
    );
    const recordingState = states.find((s) => s.status === "recording");
    expect(recordingState).toBeDefined();
    expect(recordingState?.durationSeconds).toBe(0);
  });

  it("transitions to stopped with result after stop()", async () => {
    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({ events: { onStateChange } });

    await recorder.start();
    recorder.stop();

    // Flush the setTimeout inside MockMediaRecorder.stop()
    await vi.runAllTimersAsync();

    const states: RecorderState[] = onStateChange.mock.calls.map(
      (c) => c[0] as RecorderState
    );
    const stoppedState = states.find((s) => s.status === "stopped");
    expect(stoppedState).toBeDefined();
    expect(stoppedState?.result).toBeDefined();
    expect(stoppedState?.result?.blob).toBeInstanceOf(Blob);
    expect(stoppedState?.result?.mimeType).toBe("audio/webm");
  });

  it("auto-stops when maxDurationSeconds is reached", async () => {
    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({
      maxDurationSeconds: 1,
      events: { onStateChange },
    });

    await recorder.start();

    // Advance 1.1 seconds — the 100ms tick will fire and call stop()
    await vi.advanceTimersByTimeAsync(1100);
    // Flush the onstop callback
    await vi.runAllTimersAsync();

    const states: RecorderState[] = onStateChange.mock.calls.map(
      (c) => c[0] as RecorderState
    );
    const stoppedState = states.find((s) => s.status === "stopped");
    expect(stoppedState).toBeDefined();
  });

  it("transitions to error when getUserMedia is denied", async () => {
    const denied = new DOMException("Permission denied", "NotAllowedError");
    vi.spyOn(navigator.mediaDevices, "getUserMedia").mockRejectedValueOnce(
      denied
    );

    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({ events: { onStateChange } });

    await recorder.start();

    const states: RecorderState[] = onStateChange.mock.calls.map(
      (c) => c[0] as RecorderState
    );
    const errorState = states.find((s) => s.status === "error");
    expect(errorState).toBeDefined();
    expect(errorState?.error).toBe("Microphone permission denied");
  });

  it("reset() returns to idle", async () => {
    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({ events: { onStateChange } });

    await recorder.start();
    recorder.stop();
    await vi.runAllTimersAsync();

    recorder.reset();

    expect(recorder.getState()).toMatchObject({
      status: "idle",
      durationSeconds: 0,
      error: undefined,
      result: undefined,
    });
  });

  it("calling start() while already recording is a no-op", async () => {
    const onStateChange = vi.fn();
    const recorder = new AudioRecorder({ events: { onStateChange } });

    await recorder.start();
    const callCountAfterFirst = onStateChange.mock.calls.length;

    await recorder.start(); // should be no-op
    expect(onStateChange.mock.calls.length).toBe(callCountAfterFirst);
  });
});
