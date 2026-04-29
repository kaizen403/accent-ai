"use client";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import type { HistoryEntry, Accent } from "@accent-ai/shared";
import { Trash2, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCENT_FLAGS: Record<Accent, string> = {
  british: "🇬🇧",
  american: "🇺🇸",
  australian: "🇦🇺",
  indian: "🇮🇳",
};

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.round(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function HistorySidebar({
  onReplay,
  onClear,
  className,
}: {
  onReplay: (e: HistoryEntry) => void;
  onClear: () => void;
  className?: string;
}) {
  const history = useAppStore((s) => s.history);
  const isEmpty = history.length === 0;

  return (
    <aside
      className={cn("flex flex-col gap-2 w-[280px] shrink-0", className)}
      aria-label="Conversion history"
    >
      <div className="flex items-center justify-between px-1">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          History {history.length > 0 && `(${history.length})`}
        </span>
        {!isEmpty && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            aria-label="Clear history"
            className="h-7 px-2 text-xs hover:text-red-500 hover:bg-red-950/30"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Clear
          </Button>
        )}
      </div>

      {isEmpty ? (
        <div className="rounded-lg border border-dashed border-white/10 p-6 text-center text-sm text-zinc-600">
          <Clock className="h-5 w-5 mx-auto mb-2 opacity-60" />
          No conversions yet
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {history.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => onReplay(e)}
                className="w-full text-left rounded-lg border border-white/5 bg-zinc-950/60 hover:bg-red-950/20 hover:border-red-900/40 transition-colors p-3 flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-2xl leading-none" aria-hidden>
                  {ACCENT_FLAGS[e.accent]}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium capitalize">{e.accent}</span>
                    <span className="text-xs text-muted-foreground truncate">
                      {e.voiceName}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {formatRelative(e.timestamp)} · {Math.round(e.durationSeconds)}s
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
