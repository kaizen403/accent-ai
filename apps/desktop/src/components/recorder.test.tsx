import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { installAudioMocks } from "../test/mocks/audio";
import { Recorder } from "./recorder";

beforeEach(() => {
  installAudioMocks();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function driveToRecording() {
  const recordBtn = screen.getByRole("button", { name: /record/i });
  await act(async () => {
    fireEvent.click(recordBtn);
    await vi.advanceTimersByTimeAsync(50);
  });
}

async function driveToStopped() {
  await driveToRecording();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /stop/i }));
    await vi.advanceTimersByTimeAsync(50);
  });
}

describe("Recorder component", () => {
  it("renders idle state with tap-to-record label and accessible mic button", () => {
    render(<Recorder onComplete={vi.fn()} />);

    expect(screen.getByText(/tap to record/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /record/i })
    ).toBeInTheDocument();
  });

  it("shows timer and stop control after clicking record", async () => {
    render(<Recorder onComplete={vi.fn()} />);

    await driveToRecording();

    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /stop/i })).toBeInTheDocument();
  });

  it("shows Use this take and Re-record after stopping; Use this take calls onComplete", async () => {
    const onComplete = vi.fn();
    render(<Recorder onComplete={onComplete} />);

    await driveToStopped();

    expect(
      screen.getByRole("button", { name: /use this take/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /re-record/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /use this take/i }));
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onComplete.mock.calls[0][0]).toMatchObject({
      blob: expect.any(Blob),
      mimeType: expect.any(String),
      durationSeconds: expect.any(Number),
    });
  });

  it("returns to idle and calls onReset when Re-record is clicked", async () => {
    const onReset = vi.fn();
    render(<Recorder onComplete={vi.fn()} onReset={onReset} />);

    await driveToStopped();

    expect(
      screen.getByRole("button", { name: /re-record/i })
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /re-record/i }));
    });

    expect(onReset).toHaveBeenCalledOnce();
    expect(screen.getByText(/tap to record/i)).toBeInTheDocument();
  });

  it("shows permission denied error banner when getUserMedia is rejected", async () => {
    const denied = new DOMException("Permission denied", "NotAllowedError");
    vi.spyOn(navigator.mediaDevices, "getUserMedia").mockRejectedValueOnce(
      denied
    );

    render(<Recorder onComplete={vi.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /record/i }));
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(
      screen.getByText(/microphone permission denied/i)
    ).toBeInTheDocument();
  });
});
