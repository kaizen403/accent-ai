import { vi } from "vitest";

export class MockMediaRecorder {
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;

  constructor(_stream: MediaStream, _opts?: MediaRecorderOptions) {}

  start(_timeslice?: number) {
    this.state = "recording";
    setTimeout(() => {
      this.ondataavailable?.({
        data: new Blob(["audio"], { type: "audio/webm" }),
      });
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

export const mockStream: MediaStream = {
  getTracks: () => [{ stop: vi.fn() }],
} as unknown as MediaStream;

export function installAudioMocks() {
  (globalThis as Record<string, unknown>).MediaRecorder = MockMediaRecorder;

  Object.defineProperty(globalThis, "navigator", {
    value: {
      mediaDevices: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
    },
    writable: true,
    configurable: true,
  });

  (globalThis as Record<string, unknown>).requestAnimationFrame = vi.fn(
    (cb: FrameRequestCallback) => {
      setTimeout(() => cb(0), 16);
      return 1;
    }
  );
  (globalThis as Record<string, unknown>).cancelAnimationFrame = vi.fn();
}
