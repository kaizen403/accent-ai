"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ACCENTS, ACCENT_LABELS, type Accent, type Gender } from "@accent-ai/shared";
import { useAppStore, selectVoiceForCurrentSelection } from "@/lib/store";
import { cn } from "@/lib/utils";

const ACCENT_FLAGS: Record<Accent, string> = {
  british: "🇬🇧",
  american: "🇺🇸",
  australian: "🇦🇺",
  indian: "🇮🇳",
  german: "🇩🇪",
};

export function AccentPicker({ className }: { className?: string }) {
  const selectedAccent = useAppStore((s) => s.selectedAccent);
  const selectedGender = useAppStore((s) => s.selectedGender);
  const setAccent = useAppStore((s) => s.setAccent);
  const setGender = useAppStore((s) => s.setGender);
  const currentVoice = useAppStore(selectVoiceForCurrentSelection);

  return (
    <div className={cn("flex flex-col gap-4", className)} data-testid="accent-picker">
      <div
        role="radiogroup"
        aria-label="Accent"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
      >
        {ACCENTS.map((accent) => (
          <button
            key={accent}
            role="radio"
            aria-checked={selectedAccent === accent}
            onClick={() => setAccent(accent)}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <Card
              className={cn(
                "transition-all cursor-pointer",
                selectedAccent === accent
                  ? "ring-2 ring-red-600 bg-red-950/20 scale-[1.02]"
                  : "ring-1 ring-white/10 hover:bg-white/5"
              )}
            >
              <CardContent className="p-4 flex flex-col gap-2">
                <span className="text-3xl leading-none" aria-hidden="true">
                  {ACCENT_FLAGS[accent]}
                </span>
                <span className="text-base font-semibold">
                  {ACCENT_LABELS[accent]}
                </span>
                {selectedAccent === accent && currentVoice && (
                  <span className="text-xs uppercase tracking-wider text-red-400/70">
                    {currentVoice.name}
                  </span>
                )}
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-center">
        <ToggleGroup
          type="single"
          value={selectedGender}
          onValueChange={(v) => v && setGender(v as Gender)}
          aria-label="Voice gender"
        >
          <ToggleGroupItem value="female" aria-label="Female voice">
            Female
          </ToggleGroupItem>
          <ToggleGroupItem value="male" aria-label="Male voice">
            Male
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {currentVoice && (
        <p className="text-center text-sm text-muted-foreground">
          Voice:{" "}
          <span className="font-medium text-foreground">{currentVoice.name}</span>
        </p>
      )}
    </div>
  );
}
