export function Footer() {
  return (
    <footer className="border-t border-white/5 py-3 px-4 flex items-center justify-center">
      <p className="text-xs text-muted-foreground">
        Powered by{" "}
        <a
          href="https://elevenlabs.io"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground transition-colors"
        >
          ElevenLabs
        </a>
      </p>
    </footer>
  );
}
