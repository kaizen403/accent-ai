"use client";
import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PlayerProps {
  audio: Blob | string;
  variant?: "primary" | "secondary";
  label?: string;
  className?: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function Player({ audio, variant = "primary", label, className }: PlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const ws = WaveSurfer.create({
      container: containerRef.current,
      height: 64,
      barWidth: 2,
      barGap: 2,
      barRadius: 2,
      cursorWidth: 1,
      cursorColor: variant === "primary" ? "#ef4444" : "#525252",
      waveColor: variant === "primary" ? "#3a3a3a" : "#3a3a3a",
      progressColor: variant === "primary" ? "#ef4444" : "#52525b",
      normalize: true,
    });
    wsRef.current = ws;

    ws.on("ready", () => {
      setReady(true);
      setDuration(ws.getDuration());
    });
    ws.on("play", () => setPlaying(true));
    ws.on("pause", () => setPlaying(false));
    ws.on("finish", () => setPlaying(false));
    const onTimeUpdate = () => setCurrentTime(ws.getCurrentTime());
    ws.on("audioprocess", onTimeUpdate);
    ws.on("seeking", onTimeUpdate);

    if (typeof audio === "string") {
      ws.load(audio);
    } else {
      ws.loadBlob(audio);
    }

    return () => {
      ws.destroy();
      wsRef.current = null;
    };
  }, [audio, variant]);

  return (
    <div className={cn("rounded-xl border border-white/5 bg-card p-3 flex flex-col gap-2", className)}>
      {label && (
        <div className="text-xs uppercase tracking-wider text-muted-foreground px-1">{label}</div>
      )}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="icon"
          variant={variant === "primary" ? "default" : "secondary"}
          onClick={() => wsRef.current?.playPause()}
          disabled={!ready}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <div ref={containerRef} className="flex-1 min-w-0" data-testid="waveform" />
        <span className="text-xs tabular-nums text-muted-foreground whitespace-nowrap">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}
