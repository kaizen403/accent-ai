// ElevenLabs Speech-to-Speech: 1000 characters per minute of audio
export const CHARS_PER_MINUTE = 1000;

export function estimateCharCost(durationSeconds: number): number {
  return Math.ceil((Math.max(0, durationSeconds) / 60) * CHARS_PER_MINUTE);
}

export function formatCharCost(chars: number): string {
  return chars.toLocaleString("en-US");
}
