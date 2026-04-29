"use client";
import { Minus, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function TitleBar() {
  const [tauri, setTauri] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
      setTauri(true);
    }
  }, []);

  async function getWindow() {
    const mod = await import("@tauri-apps/api/window");
    return mod.getCurrentWindow();
  }
  async function onMinimize() {
    (await getWindow()).minimize();
  }
  async function onMaximize() {
    (await getWindow()).toggleMaximize();
  }
  async function onClose() {
    (await getWindow()).close();
  }

  return (
    <div
      className="h-9 flex items-center justify-between bg-black border-b border-white/5 select-none relative z-50"
      data-tauri-drag-region
    >
      <div
        className="flex items-center gap-2 pl-4 pointer-events-none"
        data-tauri-drag-region
      >
        <div className="h-2 w-2 rounded-full bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.6)]" />
        <span className="text-xs font-semibold tracking-[0.2em] text-zinc-300 uppercase">
          AccentAI
        </span>
      </div>

      {tauri && (
        <div className="flex items-stretch h-full">
          <TitleBarButton onClick={onMinimize} aria-label="Minimize">
            <Minus className="h-3.5 w-3.5" />
          </TitleBarButton>
          <TitleBarButton onClick={onMaximize} aria-label="Maximize">
            <Square className="h-3 w-3" />
          </TitleBarButton>
          <TitleBarButton onClick={onClose} aria-label="Close" variant="close">
            <X className="h-3.5 w-3.5" />
          </TitleBarButton>
        </div>
      )}
    </div>
  );
}

function TitleBarButton({
  children,
  onClick,
  variant,
  ...rest
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "close";
  "aria-label": string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-11 h-full flex items-center justify-center text-zinc-400 transition-colors",
        variant === "close"
          ? "hover:bg-red-600 hover:text-white"
          : "hover:bg-white/10 hover:text-zinc-100"
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
