export function Footer() {
  return (
    <footer className="border-t border-border/40 px-6 py-3 text-center text-xs text-muted-foreground">
      <p>
        Powered by{" "}
        <a
          href="https://elevenlabs.io"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground transition-colors"
        >
          ElevenLabs
        </a>{" "}
        · AccentAI
      </p>
    </footer>
  );
}
