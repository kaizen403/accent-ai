export interface RecorderState {
  status: "idle" | "recording" | "stopped" | "error";
  durationSeconds: number;
  error?: string;
  result?: { blob: Blob; mimeType: string; durationSeconds: number };
}

export interface RecorderEvents {
  onStateChange: (s: RecorderState) => void;
  onLevelChange?: (level: number) => void;
}

export interface RecorderOptions {
  maxDurationSeconds?: number;
  events: RecorderEvents;
}

export class AudioRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private chunks: BlobPart[] = [];
  private startedAt = 0;
  private maxSeconds: number;
  private events: RecorderEvents;
  private tickHandle: number | null = null;
  private animHandle: number | null = null;
  private state: RecorderState = { status: "idle", durationSeconds: 0 };

  constructor(opts: RecorderOptions) {
    this.maxSeconds = opts.maxDurationSeconds ?? 300;
    this.events = opts.events;
  }

  getState(): RecorderState {
    return { ...this.state };
  }

  private setState(patch: Partial<RecorderState>) {
    this.state = { ...this.state, ...patch };
    this.events.onStateChange({ ...this.state });
  }

  async start() {
    if (this.state.status === "recording") return;
    this.chunks = [];
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission denied"
          : err instanceof Error
            ? err.message
            : "Microphone error";
      this.setState({ status: "error", error: msg });
      return;
    }

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

    try {
      this.recorder = new MediaRecorder(
        this.stream,
        mimeType ? { mimeType } : undefined
      );
    } catch {
      this.setState({ status: "error", error: "MediaRecorder not supported" });
      this.cleanup();
      return;
    }

    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.onstop = () => this.handleStop();

    this.startedAt = Date.now();
    this.recorder.start(250);
    this.setState({
      status: "recording",
      durationSeconds: 0,
      error: undefined,
      result: undefined,
    });

    if (this.events.onLevelChange) {
      try {
        this.audioCtx = new AudioContext();
        const src = this.audioCtx.createMediaStreamSource(this.stream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 1024;
        src.connect(this.analyser);
        const data = new Uint8Array(this.analyser.frequencyBinCount);
        const tickAnim = () => {
          if (!this.analyser) return;
          this.analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          this.events.onLevelChange?.(Math.min(1, rms * 2));
          this.animHandle = requestAnimationFrame(tickAnim);
        };
        this.animHandle = requestAnimationFrame(tickAnim);
      } catch {
        /* analyser is best-effort */
      }
    }

    this.tickHandle = window.setInterval(() => {
      const elapsed = Math.min(
        this.maxSeconds,
        (Date.now() - this.startedAt) / 1000
      );
      this.setState({ durationSeconds: elapsed });
      if (elapsed >= this.maxSeconds) this.stop();
    }, 100);
  }

  stop() {
    if (this.recorder && this.recorder.state !== "inactive") {
      this.recorder.stop();
    }
  }

  private handleStop() {
    const durationSeconds = Math.min(
      this.maxSeconds,
      (Date.now() - this.startedAt) / 1000
    );
    const mimeType = this.recorder?.mimeType ?? "audio/webm";
    const blob = new Blob(this.chunks, { type: mimeType });
    this.cleanup();
    this.setState({
      status: "stopped",
      durationSeconds,
      result: { blob, mimeType, durationSeconds },
    });
  }

  reset() {
    this.cleanup();
    this.setState({
      status: "idle",
      durationSeconds: 0,
      error: undefined,
      result: undefined,
    });
  }

  private cleanup() {
    if (this.tickHandle != null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    if (this.animHandle != null) {
      cancelAnimationFrame(this.animHandle);
      this.animHandle = null;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.recorder = null;
  }

  dispose() {
    this.stop();
    this.cleanup();
  }
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m.toString().padStart(2, "0")}:${r.toString().padStart(2, "0")}`;
}
