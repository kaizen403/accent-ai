#!/usr/bin/env tsx
import { ACCENT_CATALOG } from "../src/lib/voice-catalog.js";

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.error("Missing ELEVENLABS_API_KEY environment variable.");
  console.error("Get one at https://elevenlabs.io and put it in .env at repo root.");
  process.exit(1);
}

const args = process.argv.slice(2);
const accentArgIdx = args.indexOf("--accent");
const accentArg = accentArgIdx >= 0 ? args[accentArgIdx + 1]?.toLowerCase() : null;

const ACCENT_QUERY_MAP: Record<string, string> = {
  british: "British",
  american: "American",
  australian: "Australian",
  indian: "Indian",
};

interface ElevenVoiceListItem {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
  preview_url?: string;
  category?: string;
}

interface ElevenVoicesResponse {
  voices: ElevenVoiceListItem[];
}

async function fetchVoices(accent: string): Promise<ElevenVoiceListItem[]> {
  const url = new URL("https://api.elevenlabs.io/v1/shared-voices");
  url.searchParams.set("language", "en");
  url.searchParams.set("accent", accent);
  url.searchParams.set("page_size", "20");

  const res = await fetch(url, { headers: { "xi-api-key": apiKey! } });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ElevenLabs ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { voices?: ElevenVoiceListItem[] } | ElevenVoicesResponse;
  return data.voices ?? [];
}

function printCurrentCatalog() {
  console.log("\n=== CURRENT CATALOG (apps/api/src/lib/voice-catalog.ts) ===");
  for (const entry of ACCENT_CATALOG.accents) {
    console.log(`\n[${entry.label}]`);
    for (const v of entry.voices) {
      console.log(`  ${v.gender.padEnd(7)} ${v.name.padEnd(15)} ${v.voiceId}`);
    }
  }
}

function printAccentResults(label: string, voices: ElevenVoiceListItem[]) {
  console.log(`\n=== Candidate voices for accent "${label}" ===`);
  if (voices.length === 0) {
    console.log("  (no voices returned — try a different accent label)");
    return;
  }
  for (const v of voices) {
    const labels = v.labels ? Object.entries(v.labels).map(([k, val]) => `${k}=${val}`).join(", ") : "";
    console.log(`  ${v.voice_id}  ${v.name.padEnd(20)}  ${labels}`);
    if (v.preview_url) console.log(`    preview: ${v.preview_url}`);
  }
}

async function main() {
  printCurrentCatalog();

  const accentsToFetch = accentArg
    ? Object.entries(ACCENT_QUERY_MAP).filter(([k]) => k === accentArg)
    : Object.entries(ACCENT_QUERY_MAP);

  if (accentsToFetch.length === 0) {
    console.error(`Unknown --accent "${accentArg}". Choose: british | american | australian | indian`);
    process.exit(1);
  }

  for (const [, query] of accentsToFetch) {
    try {
      const voices = await fetchVoices(query);
      printAccentResults(query, voices);
    } catch (err) {
      console.error(`Failed to fetch ${query} voices:`, err instanceof Error ? err.message : err);
    }
  }

  console.log("\nDone. Audition the preview URLs above, then update voice-catalog.ts.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
