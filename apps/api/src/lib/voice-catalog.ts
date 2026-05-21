// Voice IDs below are initial placeholders from the ElevenLabs public library.
// Run `pnpm --filter @accent-ai/api curate-voices` against your API key to
// fetch the up-to-date catalog and replace any IDs that don't match
// the desired accent on audition. Indian-accented voices in particular
// should be verified — the public library evolves.

import type { AccentCatalog, AccentEntry, Voice, Accent } from "@accent-ai/shared";

const britishVoices: Voice[] = [
  { voiceId: "pqHfZKP75CvOlQylNhV4", name: "Bill", gender: "male" },
  { voiceId: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", gender: "female" },
];

const americanVoices: Voice[] = [
  { voiceId: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", gender: "male" },
  { voiceId: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", gender: "female" },
];

const australianVoices: Voice[] = [
  { voiceId: "IKne3meq5aSn9XLyUdCD", name: "Charlie", gender: "male" },
  { voiceId: "XB0fDUnXU5powFXDhCwa", name: "Charlotte", gender: "female" },
];

const indianVoices: Voice[] = [
  { voiceId: "yoZ06aMxZJJ28mfd3POQ", name: "Sam", gender: "male" },
  { voiceId: "MF3mGyEYCl7XYWbV9V6O", name: "Elli", gender: "female" },
];

const germanVoices: Voice[] = [
  { voiceId: "ErXwobaYiN019PkySvjV", name: "Antoni", gender: "male" },
  { voiceId: "ThT5KcBeYPX3keUQqHPh", name: "Dorothy", gender: "female" },
];

export const ACCENT_CATALOG: AccentCatalog = {
  accents: [
    { id: "british", label: "British", voices: britishVoices },
    { id: "american", label: "American", voices: americanVoices },
    { id: "australian", label: "Australian", voices: australianVoices },
    { id: "indian", label: "Indian", voices: indianVoices },
    { id: "german", label: "German", voices: germanVoices },
  ],
};

export const ALLOWED_VOICE_IDS: ReadonlySet<string> = new Set(
  ACCENT_CATALOG.accents.flatMap((a) => a.voices.map((v) => v.voiceId))
);

export function isVoiceIdAllowed(id: string | undefined | null): boolean {
  return typeof id === "string" && ALLOWED_VOICE_IDS.has(id);
}

export function getVoicesForAccent(accent: Accent): Voice[] {
  const entry = ACCENT_CATALOG.accents.find((a) => a.id === accent);
  return entry ? entry.voices : [];
}

export function findVoiceById(voiceId: string): { voice: Voice; accent: Accent } | null {
  for (const entry of ACCENT_CATALOG.accents) {
    const found = entry.voices.find((v) => v.voiceId === voiceId);
    if (found) return { voice: found, accent: entry.id };
  }
  return null;
}
