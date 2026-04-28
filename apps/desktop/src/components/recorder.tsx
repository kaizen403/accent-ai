"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Mic, Square, RotateCcw, Check, MicOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AudioRecorder, formatDuration } from "@/lib/recorder";
import type { RecorderState } from "@/lib/recorder";
import { MAX_RECORDING_SECONDS } from "@accent-ai/shared";

export interface RecorderProps {
  maxDurationSeconds?: number;
  onComplete: (result: {
    blob: Blob;
    mimeType: string;
    durationSeconds: number;
  }) => void;
  onReset?: () => void;
  className?: string;
}

const BAR_COUNT = 24;

export function Recorder({
  maxDurationSeconds = MAX_RECORDING_SECONDS,
  onComplete,
  onReset,
  className,
}: RecorderProps) {
  const recorderRef = useRef<AudioRecorder | null>(null);
  const [recState, setRecState] = useState<RecorderState>({
    status: "idle",
    durationSeconds: 0,
  });
  const [level, setLevel] = useState(0);
  const [bars, setBars] = useState<number[]>(Array(BAR_COUNT).fill(0.08));

  useEffect(() => {
    const rec = new AudioRecorder({
      maxDurationSeconds,
      events: {
        onStateChange: (s) => setRecState({ ...s }),
        onLevelChange: (l) => setLevel(l),
      },
    });
    recorderRef.current = rec;
    return () => {
      rec.dispose();
    };
  }, [maxDurationSeconds]);

  useEffect(() => {
    if (recState.status !== "recording") return;
    setBars((prev) => {
      const next = [...prev.slice(1), Math.max(0.08, level)];
      return next;
    });
  }, [level, recState.status]);

  useEffect(() => {
    if (recState.status !== "recording") {
      setBars(Array(BAR_COUNT).fill(0.08));
    }
  }, [recState.status]);

  useEffect(() => {
    function onToggle() {
      if (recState.status === "idle" || recState.status === "error") {
        recorderRef.current?.start();
      } else if (recState.status === "recording") {
        recorderRef.current?.stop();
      }
    }
    document.addEventListener("accent-ai:toggle-record", onToggle);
    return () => document.removeEventListener("accent-ai:toggle-record", onToggle);
  }, [recState.status]);

  const handleRecord = useCallback(() => {
    recorderRef.current?.start();
  }, []);

  const handleStop = useCallback(() => {
    recorderRef.current?.stop();
  }, []);

  const handleUse = useCallback(() => {
    if (recState.result) {
      onComplete(recState.result);
    }
  }, [recState.result, onComplete]);

  const handleReRecord = useCallback(() => {
    recorderRef.current?.reset();
    onReset?.();
  }, [onReset]);

  const { status, durationSeconds, error, result } = recState;
  const maxLabel = formatDuration(maxDurationSeconds);
  const currentLabel = formatDuration(durationSeconds);
  const nearLimit = durationSeconds >= maxDurationSeconds * 0.9;

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-8 select-none",
        className
      )}
    >
      {status === "error" && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          <MicOff className="size-4 shrink-0" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      {(status === "idle" || status === "recording" || status === "error") && (
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            {status === "recording" && (
              <>
                <span className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
                <span className="absolute inset-[-6px] rounded-full border-2 border-red-400/60 animate-pulse" />
              </>
            )}

            {status === "idle" || status === "error" ? (
              <button
                type="button"
                aria-label="Start recording"
                onClick={handleRecord}
                className={cn(
                  "relative flex size-24 items-center justify-center rounded-full",
                  "bg-zinc-900 dark:bg-zinc-100",
                  "shadow-lg shadow-zinc-900/20 dark:shadow-zinc-100/10",
                  "transition-all duration-200",
                  "hover:scale-105 hover:shadow-xl hover:shadow-zinc-900/30 dark:hover:shadow-zinc-100/20",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 focus-visible:ring-offset-2",
                  "active:scale-95"
                )}
              >
                <Mic className="size-9 text-zinc-50 dark:text-zinc-900" />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Stop recording"
                onClick={handleStop}
                className={cn(
                  "relative flex size-24 items-center justify-center rounded-full",
                  "bg-red-500 dark:bg-red-500",
                  "shadow-lg shadow-red-500/30",
                  "transition-all duration-200",
                  "hover:scale-105 hover:bg-red-600 hover:shadow-xl hover:shadow-red-500/40",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2",
                  "active:scale-95"
                )}
              >
                <Square className="size-8 fill-white text-white" />
              </button>
            )}
          </div>

          {status === "recording" ? (
            <div className="flex flex-col items-center gap-4">
              <div
                className={cn(
                  "font-mono text-3xl font-semibold tabular-nums tracking-tight",
                  nearLimit
                    ? "text-red-500 dark:text-red-400"
                    : "text-zinc-900 dark:text-zinc-50"
                )}
              >
                {currentLabel}
                <span className="text-base font-normal text-zinc-400 dark:text-zinc-500">
                  {" "}
                  / {maxLabel}
                </span>
              </div>

              <div
                className="flex items-end gap-[3px]"
                aria-hidden="true"
              >
                {bars.map((h, i) => (
                  <div
                    key={i}
                    className="w-[3px] rounded-full bg-red-400 dark:bg-red-500 transition-all duration-75"
                    style={{ height: `${Math.round(h * 40 + 4)}px` }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Tap to record
            </p>
          )}
        </div>
      )}

      {status === "stopped" && result && (
        <div className="flex flex-col items-center gap-6 w-full max-w-xs">
          <div className="flex flex-col items-center gap-1">
            <div className="font-mono text-4xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatDuration(result.durationSeconds)}
            </div>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">
              recorded
            </p>
          </div>

          <div
            className="flex items-end gap-[3px] opacity-40"
            aria-hidden="true"
          >
            {Array.from({ length: BAR_COUNT }, (_, i) => {
              const t = i / BAR_COUNT;
              const h = 0.15 + 0.7 * Math.sin(t * Math.PI) * (0.5 + 0.5 * Math.sin(t * 7));
              return (
                <div
                  key={i}
                  className="w-[3px] rounded-full bg-zinc-500 dark:bg-zinc-400"
                  style={{ height: `${Math.round(h * 40 + 4)}px` }}
                />
              );
            })}
          </div>

          <div className="flex flex-col gap-2 w-full">
            <Button
              size="lg"
              className="w-full gap-2"
              onClick={handleUse}
            >
              <Check className="size-4" />
              Use this take
            </Button>
            <Button
              variant="ghost"
              size="lg"
              className="w-full gap-2"
              onClick={handleReRecord}
            >
              <RotateCcw className="size-4" />
              Re-record
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
