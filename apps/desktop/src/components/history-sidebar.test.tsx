import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { HistorySidebar } from "./history-sidebar";
import { useAppStore } from "@/lib/store";
import type { HistoryEntry } from "@accent-ai/shared";

function resetStore() {
  useAppStore.setState({ history: [] });
}

function makeEntry(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: Math.random().toString(36).slice(2),
    timestamp: Date.now(),
    accent: "british",
    gender: "female",
    voiceId: "voice-brit-f",
    voiceName: "Charlotte",
    durationSeconds: 30,
    audioPath: "test.mp3",
    ...overrides,
  };
}

describe("HistorySidebar", () => {
  beforeEach(() => {
    resetStore();
    vi.clearAllMocks();
  });

  it("shows empty state when no history", () => {
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByText(/no conversions yet/i)).toBeInTheDocument();
  });

  it("renders 3 buttons when 3 entries exist", () => {
    useAppStore.setState({
      history: [makeEntry(), makeEntry(), makeEntry()],
    });
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    const buttons = screen.getAllByRole("button");
    const entryButtons = buttons.filter(
      (b) => !b.getAttribute("aria-label")?.includes("Clear")
    );
    expect(entryButtons).toHaveLength(3);
  });

  it("clicking an entry button calls onReplay with the entry", () => {
    const entry = makeEntry({ voiceName: "Charlotte" });
    useAppStore.setState({ history: [entry] });
    const onReplay = vi.fn();
    render(<HistorySidebar onReplay={onReplay} onClear={vi.fn()} />);
    const entryButton = screen.getByText("Charlotte").closest("button");
    expect(entryButton).not.toBeNull();
    fireEvent.click(entryButton!);
    expect(onReplay).toHaveBeenCalledWith(entry);
  });

  it("clicking Clear calls onClear", () => {
    useAppStore.setState({ history: [makeEntry()] });
    const onClear = vi.fn();
    render(<HistorySidebar onReplay={vi.fn()} onClear={onClear} />);
    const clearBtn = screen.getByRole("button", { name: /clear history/i });
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("shows count when entries exist", () => {
    useAppStore.setState({
      history: [makeEntry(), makeEntry(), makeEntry()],
    });
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByText(/\(3\)/)).toBeInTheDocument();
  });

  it("does not show Clear button when history is empty", () => {
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: /clear history/i })
    ).not.toBeInTheDocument();
  });

  it("recent entry shows 'just now' for timestamp within last minute", () => {
    const entry = makeEntry({ timestamp: Date.now() - 10000 });
    useAppStore.setState({ history: [entry] });
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByText(/just now/i)).toBeInTheDocument();
  });

  it("entry from 2 minutes ago shows '2m ago'", () => {
    const entry = makeEntry({ timestamp: Date.now() - 2 * 60 * 1000 });
    useAppStore.setState({ history: [entry] });
    render(<HistorySidebar onReplay={vi.fn()} onClear={vi.fn()} />);
    expect(screen.getByText(/2m ago/)).toBeInTheDocument();
  });
});
