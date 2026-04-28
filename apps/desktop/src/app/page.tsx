"use client";

import { useEffect, useCallback } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw, Wand2, RotateCcw, Download, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Recorder } from "@/components/recorder";
import { AccentPicker } from "@/components/accent-picker";
import { Player } from "@/components/player";
import { HistorySidebar } from "@/components/history-sidebar";
import { useAppStore, selectVoiceForCurrentSelection } from "@/lib/store";
import { fetchVoiceCatalog, convertAudio } from "@/lib/api";
import { estimateCharCost, formatCharCost } from "@/lib/cost";
import { handleApiError } from "@/lib/error-toasts";
import {
  addHistoryEntry,
  loadHistory,
  loadHistoryAudio,
  clearHistory as clearHistoryStorage,
} from "@/lib/history-storage";
import type { RecordingResult, ConvertedAudio } from "@/lib/store";
import type { HistoryEntry } from "@accent-ai/shared";

async function saveAsMP3(blob: Blob, accent: string) {
  try {
    if (typeof window === "undefined") return;
    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      const filename = `accent-${accent}-${Date.now()}.mp3`;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const savedPath = await invoke<string>("save_audio_to_file", {
        bytes: Array.from(bytes),
        filename,
      });
      toast.success("Saved", { description: savedPath });
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `accent-${accent}-${Date.now()}.mp3`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Downloaded");
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Save failed");
  }
}

export default function Home() {
  const catalog = useAppStore((s) => s.catalog);
  const catalogStatus = useAppStore((s) => s.catalogStatus);
  const catalogError = useAppStore((s) => s.catalogError);
  const setCatalog = useAppStore((s) => s.setCatalog);
  const setCatalogStatus = useAppStore((s) => s.setCatalogStatus);

  const recording = useAppStore((s) => s.recording);
  const setRecording = useAppStore((s) => s.setRecording);

  const converting = useAppStore((s) => s.converting);
  const setConverting = useAppStore((s) => s.setConverting);
  const converted = useAppStore((s) => s.converted);
  const setConverted = useAppStore((s) => s.setConverted);
  const setConversionError = useAppStore((s) => s.setConversionError);

  const selectedAccent = useAppStore((s) => s.selectedAccent);
  const selectedGender = useAppStore((s) => s.selectedGender);
  const currentVoice = useAppStore(selectVoiceForCurrentSelection);
  const resetSession = useAppStore((s) => s.resetSession);

  const pushHistory = useAppStore((s) => s.pushHistory);
  const setHistory = useAppStore((s) => s.setHistory);
  const storeClearHistory = useAppStore((s) => s.clearHistory);

  const loadCatalog = useCallback(async () => {
    setCatalogStatus("loading");
    try {
      const data = await fetchVoiceCatalog();
      setCatalog(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load voices";
      setCatalogStatus("error", msg);
    }
  }, [setCatalog, setCatalogStatus]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    loadHistory().then((entries) => {
      setHistory(entries);
    });
  }, [setHistory]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== "Space") return;
      const target = e.target as HTMLElement;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || target.isContentEditable) return;
      document.dispatchEvent(new CustomEvent("accent-ai:toggle-record"));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleRecordingComplete = useCallback(
    (result: RecordingResult) => {
      setRecording(result);
    },
    [setRecording]
  );

  const handleRecordingReset = useCallback(() => {
    setRecording(null);
  }, [setRecording]);

  const handleConvert = useCallback(async () => {
    if (!recording || !currentVoice) return;
    setConverting(true);
    setConversionError(null);
    try {
      const { blob, mimeType } = await convertAudio({
        audio: recording.blob,
        voiceId: currentVoice.voiceId,
        durationSeconds: recording.durationSeconds,
      });
      const convertedAudio: ConvertedAudio = {
        blob,
        mimeType,
        accent: selectedAccent,
        gender: selectedGender,
        voiceId: currentVoice.voiceId,
        voiceName: currentVoice.name,
        sourceDurationSeconds: recording.durationSeconds,
      };
      setConverted(convertedAudio);
      toast.success("Conversion complete");

      const { entry } = await addHistoryEntry({
        accent: selectedAccent,
        gender: selectedGender,
        voiceId: currentVoice.voiceId,
        voiceName: currentVoice.name,
        durationSeconds: recording.durationSeconds,
        audioBlob: blob,
        audioMimeType: mimeType,
      });
      pushHistory(entry);
    } catch (err) {
      handleApiError(err);
      setConversionError(err instanceof Error ? err.message : "Unknown error");
    }
  }, [
    recording,
    currentVoice,
    selectedAccent,
    selectedGender,
    setConverting,
    setConversionError,
    setConverted,
    pushHistory,
  ]);

  const handleTryAnother = useCallback(() => {
    setConverted(null);
  }, [setConverted]);

  const handleRecordAgain = useCallback(() => {
    resetSession();
  }, [resetSession]);

  const handleReplay = useCallback(
    async (entry: HistoryEntry) => {
      const blob = await loadHistoryAudio(entry);
      if (!blob) {
        toast.error("Audio file not found");
        return;
      }
      const replayConverted: ConvertedAudio = {
        blob,
        mimeType: "audio/mpeg",
        accent: entry.accent,
        gender: entry.gender,
        voiceId: entry.voiceId,
        voiceName: entry.voiceName,
        sourceDurationSeconds: entry.durationSeconds,
      };
      setConverted(replayConverted);
    },
    [setConverted]
  );

  const handleClearHistory = useCallback(async () => {
    await clearHistoryStorage();
    storeClearHistory();
    toast.success("History cleared");
  }, [storeClearHistory]);

  const charCost = recording ? estimateCharCost(recording.durationSeconds) : 0;
  const isConverted = !!converted;

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1100px] px-6 py-12 flex flex-row gap-6">
        <HistorySidebar
          onReplay={handleReplay}
          onClear={handleClearHistory}
          className="hidden lg:flex"
        />

        <div className="flex-1 flex flex-col gap-10 min-w-0">
          <header className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-foreground">AccentAI</span>
            {catalogStatus === "loading" && (
              <Loader2 className="size-3 animate-spin text-muted-foreground" />
            )}
          </header>

          {catalogStatus === "error" && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-5 py-4 flex items-center justify-between gap-4">
              <p className="text-sm text-destructive">
                {catalogError ?? "Failed to load voice catalog."}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={loadCatalog}
                className="shrink-0 gap-1.5"
              >
                <RefreshCw className="size-3.5" />
                Retry
              </Button>
            </div>
          )}

          {!isConverted && (
            <section className="flex flex-col items-center gap-10">
              <div className="flex flex-col items-center gap-3 text-center">
                <Recorder
                  onComplete={handleRecordingComplete}
                  onReset={handleRecordingReset}
                />
                {!recording && (
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Record up to 5 minutes. We&apos;ll convert your speech to your chosen accent.
                  </p>
                )}
              </div>

              {recording && (
                <div className="w-full">
                  <Player
                    audio={recording.blob}
                    variant="secondary"
                    label="Your recording"
                  />
                </div>
              )}

              <div className={recording ? "w-full" : "w-full opacity-50 pointer-events-none"}>
                {catalogStatus === "loading" ? (
                  <div data-testid="catalog-skeleton" aria-busy="true" className="h-16 rounded-xl bg-muted animate-pulse" />
                ) : (
                  <AccentPicker />
                )}
              </div>

              {recording && (
                <div className="w-full flex flex-col gap-4">
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>
                      Estimated cost:{" "}
                      <span className="font-medium text-foreground">
                        ~{formatCharCost(charCost)} characters
                      </span>
                    </span>
                    {currentVoice && (
                      <span>
                        Will sound like:{" "}
                        <span className="font-medium text-foreground">
                          {currentVoice.name}
                        </span>
                      </span>
                    )}
                  </div>

                  <Button
                    size="lg"
                    className="w-full gap-2"
                    onClick={handleConvert}
                    disabled={converting || !currentVoice || !catalog}
                  >
                    {converting ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Converting…
                      </>
                    ) : (
                      <>
                        <Wand2 className="size-4" />
                        Convert
                      </>
                    )}
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={handleRecordAgain}
                    disabled={converting}
                  >
                    <RotateCcw className="size-3.5" />
                    Re-record
                  </Button>
                </div>
              )}
            </section>
          )}

          {isConverted && converted && recording && (
            <section className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <Player
                  audio={recording.blob}
                  variant="secondary"
                  label="Your recording"
                />
                <Player
                  audio={converted.blob}
                  variant="primary"
                  label={`Converted · ${converted.voiceName}`}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleTryAnother}
                >
                  <Repeat2 className="size-3.5" />
                  Try another accent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => saveAsMP3(converted.blob, converted.accent)}
                >
                  <Download className="size-3.5" />
                  Save as MP3
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleRecordAgain}
                >
                  <RotateCcw className="size-3.5" />
                  Record again
                </Button>
              </div>
            </section>
          )}

          {isConverted && converted && !recording && (
            <section className="flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <Player
                  audio={converted.blob}
                  variant="primary"
                  label={`Converted · ${converted.voiceName}`}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleRecordAgain}
                >
                  <RotateCcw className="size-3.5" />
                  Record again
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
