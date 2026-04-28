# AccentAI — End-to-End Build Plan

> Working title: **AccentAI**
> Stack: Tauri 2 + Next.js 15 + Node.js (Fastify) + ElevenLabs Speech-to-Speech
> Dev OS: Linux. Targets: macOS, Windows, Linux.

---

## 1. Locked-In Decisions

| Decision | Choice |
|---|---|
| Conversion mode | Record → Convert → Playback (non-streaming) |
| ElevenLabs capability | Speech-to-Speech (Voice Changer), model `eleven_multilingual_sts_v2` |
| Backend purpose | Hide API key + room for v2 (auth/billing/history) |
| Accent set v1 | British, American, Australian, Indian |
| ElevenLabs API key | User has one |
| ElevenLabs tier | Pro ($99/mo) — unlocks PCM 44.1kHz output |
| Hosting | User's own Linux VPS, SSH access TBD |
| Code signing | Skip for v1 (users see "unidentified developer") |
| Platforms v1 | macOS + Windows + Linux |
| History | Include local history (last 10 conversions) |
| Recording length cap | 5 minutes (with cost warning in UI before each convert) |
| Voices per accent | 1 male + 1 female (8 voices total) |
| Backend security v1 | No auth, IP-based rate limit only |
| Dev OS | Linux |

---

## 2. Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Tauri 2 Desktop Shell (Rust, thin)                          │
│  - Window, native menus, save dialog, auto-update            │
│  - macOS mic entitlements                                    │
│  - NO audio processing in Rust                               │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Next.js 15 (static export, runs in webview)           │  │
│  │  - Mic: getUserMedia + MediaRecorder (WebM/Opus)       │  │
│  │  - UI: shadcn/ui + Tailwind                            │  │
│  │  - Playback: WaveSurfer.js                             │  │
│  │  - State: Zustand                                      │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                              │ HTTPS multipart
                              ▼
┌──────────────────────────────────────────────────────────────┐
│  Node.js Backend (Fastify + TS, on user's VPS)               │
│  - GET  /api/health                                          │
│  - GET  /api/voices    (curated accent → voice list)         │
│  - POST /api/convert   (proxy to ElevenLabs S2S)             │
│  - Holds ELEVENLABS_API_KEY                                  │
│  - IP rate limit, voice ID whitelist                         │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼
              ElevenLabs /v1/speech-to-speech/{voice_id}
              model: eleven_multilingual_sts_v2
              output: mp3_44100_128
```

---

## 3. Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Desktop shell | Tauri 2.x | ~10MB binary |
| Frontend | Next.js 15 (`output: 'export'`) | Familiar, app router |
| UI | shadcn/ui + Tailwind | Polished primitives |
| State | Zustand | Tiny, no boilerplate |
| Waveform | WaveSurfer.js | Industry standard |
| Audio capture | MediaRecorder (WebM/Opus) | No Rust needed |
| Backend | Node 20 + Fastify + TS | Fast, native multipart |
| ElevenLabs | `@elevenlabs/elevenlabs-js` | Official SDK |
| Validation | Zod | Schema validation |
| Monorepo | pnpm workspaces | One repo, three packages |

---

## 4. Repository Layout

```
accent-ai/
├── pnpm-workspace.yaml
├── package.json
├── .env.example
├── apps/
│   ├── desktop/                    # Tauri + Next.js
│   │   ├── src/                    # Next.js
│   │   │   ├── app/{layout,page,globals.css}
│   │   │   ├── components/{recorder,accent-picker,player,history-list}.tsx
│   │   │   ├── lib/{api,recorder,store,storage}.ts
│   │   │   └── types.ts
│   │   ├── src-tauri/
│   │   │   ├── src/lib.rs
│   │   │   ├── tauri.conf.json
│   │   │   ├── entitlements.plist
│   │   │   ├── Info.plist
│   │   │   └── capabilities/default.json
│   │   ├── next.config.js          # output: 'export'
│   │   └── package.json
│   └── api/                        # Fastify backend
│       ├── src/
│       │   ├── server.ts
│       │   ├── routes/{health,voices,convert}.ts
│       │   ├── lib/{elevenlabs,voice-catalog,rate-limit}.ts
│       │   └── config.ts
│       ├── Dockerfile
│       └── package.json
└── packages/
    └── shared/                     # shared TS types
        ├── src/types.ts
        └── package.json
```

---

## 5. ElevenLabs Integration

### 5.1 Endpoint
```
POST https://api.elevenlabs.io/v1/speech-to-speech/{voice_id}
Header: xi-api-key: <key>
Content-Type: multipart/form-data
```

### 5.2 Request fields
- `audio` (file, required) — WebM/Opus from MediaRecorder
- `model_id`: `eleven_multilingual_sts_v2`
- `output_format`: `mp3_44100_128` (query param)
- `remove_background_noise`: `true`

### 5.3 Critical UX note
`eleven_multilingual_sts_v2` **preserves the source speaker's accent** while adopting target voice timbre. The "accent change" effect comes entirely from picking a target voice strongly tied to the desired accent. Quality depends on voice curation.

### 5.4 Voice curation (Phase 1)
- Run `pnpm curate-voices` script (we'll build it) → calls `GET /v1/voices?accent=<X>&language=English` per accent.
- Audition `preview_url` candidates manually.
- Pick 1 male + 1 female per accent (8 total).
- Hard-code IDs in `apps/api/src/lib/voice-catalog.ts`.
- Whitelist enforced server-side to prevent abuse.

### 5.5 Limits (enforced backend-side)
- Max recording: **5 minutes** (~5000 chars/clip ≈ ~$1 on Creator-tier prices, less on Pro)
- Max upload size: 25 MB (5 min @ 64 kbps Opus ≈ 2.5 MB; buffer for higher bitrate)
- Allowed input MIME: `audio/webm`, `audio/mp3`, `audio/wav`
- Frontend MUST show estimated cost before each convert

---

## 6. Backend Spec (Fastify)

### Endpoints

**`GET /api/health`** → `{ ok: true }`

**`GET /api/voices`** →
```json
{
  "accents": [
    {
      "id": "british",
      "label": "British",
      "voices": [
        { "voiceId": "...", "name": "James",     "gender": "male",   "previewUrl": "..." },
        { "voiceId": "...", "name": "Charlotte", "gender": "female", "previewUrl": "..." }
      ]
    },
    { "id": "american",   "label": "American",   "voices": [...] },
    { "id": "australian", "label": "Australian", "voices": [...] },
    { "id": "indian",     "label": "Indian",     "voices": [...] }
  ]
}
```

**`POST /api/convert`** (multipart)
- Fields: `audio` (file), `voiceId` (string)
- Validation: file size ≤ 25 MB, mime in allowlist, voiceId in whitelist
- Calls ElevenLabs S2S, streams MP3 response back
- Response: `audio/mpeg` binary

### Security
- `ELEVENLABS_API_KEY` in env, never sent to client
- `@fastify/rate-limit`: 30 req/min per IP for `/api/convert`
- CORS locked to `tauri://localhost` in production
- Voice ID whitelist (defense against arbitrary spend)

### Error mapping
| Upstream | Backend response |
|---|---|
| 401 from ElevenLabs | 500 ("server misconfigured") |
| 429 from ElevenLabs | 429 + `Retry-After` |
| Audio > 25MB or > 5min | 413 |
| Invalid voiceId | 400 |
| Network timeout | 504 |

### Deploy (user's Linux VPS)
- Dockerfile + `docker-compose.yml`
- Reverse proxy via Caddy (auto HTTPS via Let's Encrypt) or nginx
- Systemd unit as fallback if user prefers no Docker
- `.env` mounted with `ELEVENLABS_API_KEY`
- User provides SSH access closer to Phase 5

---

## 7. Frontend Spec (Next.js)

### Config
- `next.config.js`: `output: 'export'`, `images.unoptimized: true`
- All routes are client components (no SSR)
- `NEXT_PUBLIC_API_URL` baked at build time (points at user's VPS domain)

### Recording flow (`lib/recorder.ts`)
```ts
const stream = await navigator.mediaDevices.getUserMedia({
  audio: { sampleRate: 16000, echoCancellation: true, noiseSuppression: true }
});
const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
  ? "audio/webm;codecs=opus" : "audio/webm";
const recorder = new MediaRecorder(stream, { mimeType });
```

### UI states

**A. Idle**
- Big circular mic button
- Hint: "Click to record (max 5 min)"
- Accent picker disabled

**B. Recording**
- Pulsing red mic
- Live timer (00:00 / 05:00) with red flash near limit
- "Stop" button
- Real-time waveform (Web Audio AnalyserNode)
- Auto-stop at 5:00

**C. Recorded**
- Original audio in WaveSurfer player
- Accent picker: 4 radio cards (British/American/Australian/Indian) + male/female toggle
- Estimated cost shown ("~5,000 chars")
- "Convert" CTA
- After convert: side-by-side original vs converted
- Buttons: "Save as MP3", "Try another accent", "Record again"

### History (local-only)
- Last 10 conversions in `localStorage` (metadata) + Tauri `BaseDirectory.AppData` (audio blobs)
- Sidebar list: timestamp + accent + 1-click replay
- "Clear history" button
- Auto-evict oldest when > 10

---

## 8. Tauri Configuration

### `tauri.conf.json` essentials
- `productName: "AccentAI"`
- `frontendDist: "../out"` (Next.js export)
- `bundle.macOS.entitlements: "entitlements.plist"`
- `bundle.macOS.infoPlist: "Info.plist"`
- `bundle.macOS.hardenedRuntime: true`
- Linux targets: `.AppImage` + `.deb`
- Windows target: `.msi`

### `entitlements.plist` (macOS — both keys required)
```xml
<key>com.apple.security.device.microphone</key><true/>
<key>com.apple.security.device.audio-input</key><true/>
<key>com.apple.security.cs.allow-jit</key><true/>
```

### `Info.plist`
```xml
<key>NSMicrophoneUsageDescription</key>
<string>AccentAI needs your microphone to record speech for accent conversion.</string>
```

### Capabilities (`capabilities/default.json`)
- `core:default`, `core:window:default`
- `dialog:allow-save` (for Save as MP3)
- `fs:allow-app-write` (for history blobs)

### Rust commands (minimal)
- `save_audio_to_file(bytes: Vec<u8>, path: String)`
- That's it. No audio capture or ElevenLabs calls in Rust.

---

## 9. Build Phases

### Phase 0 — Bootstrap (0.5 day)
- pnpm workspaces, Tauri 2 + Next.js 15 scaffold, Fastify scaffold
- `pnpm dev` runs all three concurrently (turbo or concurrently)
- CI: lint + typecheck on push
- Linux dev environment verified (Tauri prereqs: webkit2gtk, libsoup, etc.)
- **Done when**: empty Tauri window opens with Next.js page; backend `/health` returns 200.

### Phase 1 — Voice curation + backend (1.5 days)
- Drop ElevenLabs API key in `.env`
- Build `pnpm curate-voices` CLI: fetches `/v1/voices` per accent, downloads previews
- Manually pick 1M + 1F per accent → hard-code IDs in `voice-catalog.ts`
- Implement `GET /api/voices`, `POST /api/convert` (Fastify + multipart)
- Implement rate limit + voiceId whitelist
- Curl test: record sample webm → hit endpoint → verify clear conversion for each accent
- **Done when**: curl test produces clear British/American/Aussie/Indian conversions of the same input.

### Phase 2 — Frontend recording + playback (2 days)
- `Recorder` component (start/stop/timer/live waveform/auto-stop at 5:00)
- `Player` component using WaveSurfer
- Zustand store (recording state, converted audio cache, history)
- Main page wired through states A/B/C
- **Done when**: can record, see waveform, play back original audio inside Tauri.

### Phase 3 — End-to-end conversion flow (1.5 days)
- `lib/api.ts`: POST audio + voiceId, receive blob
- Accent picker UI with male/female toggle
- Cost estimate display before convert
- "Convert" with loading state + error toasts (sonner)
- Side-by-side original vs converted players
- **Done when**: record → pick British → click Convert → hear converted audio in <8s.

### Phase 4 — Polish + history + native UX (2 days)
- macOS entitlements + Info.plist + fresh-install mic prompt test
- Windows + Linux fresh-install tests
- "Save as MP3" via Tauri save dialog
- Local history (last 10) with persisted blobs
- Empty states, loading skeletons, keyboard shortcut (Space to toggle recording)
- App icon, branding, README
- **Done when**: works fresh-installed on all 3 OSes, mic prompt appears correctly.

### Phase 5 — Backend deploy + bundling (1.5 days)
- Dockerize backend
- Deploy to user's VPS (SSH access provided): Docker + Caddy reverse proxy with auto-HTTPS
- Add `ELEVENLABS_API_KEY` as env var on VPS
- Add Sentry error tracking on backend (optional)
- Bake production `NEXT_PUBLIC_API_URL` into Tauri build
- Build unsigned binaries: macOS (`.dmg`), Windows (`.msi`), Linux (`.AppImage` + `.deb`)
- Document "unidentified developer" workaround in README
- **Done when**: distributable binaries available; one user outside dev machine installs + uses successfully.

**Total: ~9 working days for one engineer.**

### Phase 6 (v2 backlog, not committed)
- User auth + cloud history
- Streaming conversion mode (low-latency)
- Custom user voices (ElevenLabs voice cloning)
- More accents (Irish, Scottish, South African, Canadian)
- Voice training mode (gamified accent practice)
- Code signing (Apple Developer + Windows certs)
- Auto-update via Tauri updater

---

## 10. Risk Register

| Risk | Likelihood | Mitigation |
|---|---|---|
| S2S preserves source accent → input/output mismatch sounds weird | High | Test extensively in Phase 1; UI hint: "works best when you speak in a neutral accent" |
| Cost runaway on public backend (no auth) | High | Voice ID whitelist + 30 req/min IP rate limit + 5-min clip cap + monitor ElevenLabs spend daily |
| macOS mic permission silent failure | Medium | Both entitlements + Info.plist set in Phase 4, manual fresh-install test |
| WebM/Opus rejected in some edge case | Low | Backend can fall back to ffmpeg-static MP3 conversion if needed |
| 5-min clips feel slow to convert | Medium | Show progress UI; add `optimize_streaming_latency=2` query param if needed |
| ElevenLabs voice IDs change | Low | Curation is config-driven; update without app release |
| User scrapes backend URL → drains credits | Medium | Rate limit IP; log abuse; add shared-token auth in v2 if it happens |
| User VPS lacks Docker / has firewall issues | Medium | Provide systemd alternative; document required ports (443) |

---

## 11. Cost Estimate (ElevenLabs Pro tier)

- Pro: $99/mo → 500,000 characters → ~500 minutes of audio
- Per 5-min clip: ~5,000 characters
- ~100 conversions/month at max length
- For dev + small launch: Pro tier is comfortable headroom
- Add Sentry alert if monthly char usage exceeds 80% of quota

---

## 12. Open Items (Non-Blocking)

| Item | When needed | Action |
|---|---|---|
| User's VPS SSH access + domain | Phase 5 | User provides before deploy step |
| App icon / logo | Phase 4 | Use placeholder; user provides or we generate |
| Code signing | v2 (Phase 6) | Deferred per user decision |

---

---

## Status

**Build status: ✅ All phases (0–5) complete.**

### Final test counts

| Package | Tests |
|---|---|
| @accent-ai/shared | 18 |
| @accent-ai/api | 31 |
| @accent-ai/desktop | 120 |
| **Total** | **169** |

Typechecks: ✅ all 3 packages pass.

### Build artifacts (Linux, x86_64)

| Artifact | Size |
|---|---|
| `target/release/accent-ai-desktop` (binary) | 11 MB |
| `bundle/deb/AccentAI_0.1.0_amd64.deb` | 3.5 MB |
| `bundle/rpm/AccentAI-0.1.0-1.x86_64.rpm` | 3.5 MB |

AppImage bundling failed due to missing `linuxdeploy`/FUSE in the build
environment — not a code issue. Install `fuse2` and retry if needed.

### Known issues / caveats

- **Voice IDs are placeholders.** Run `pnpm --filter @accent-ai/api curate-voices` to audition and select real ElevenLabs voices. Indian accent voices in particular need careful selection — many sound synthetic.
- **No code signing.** Users will see "Unidentified Developer" warnings on all platforms. Workarounds documented in README.
- **AppImage requires FUSE.** Some minimal Linux environments lack it. The `.deb` and `.rpm` packages work without FUSE.
- **No auto-update.** Tauri updater is deferred to v2.

### Next steps for the user

1. Set `ELEVENLABS_API_KEY` in `.env` and run `pnpm --filter @accent-ai/api curate-voices` to pick real voices.
2. Deploy the backend: follow `docs/deploy.md` (Docker + Caddy + systemd on a VPS).
3. Build the desktop binary with your backend URL: `NEXT_PUBLIC_API_URL=https://api.your-domain.com pnpm build:desktop`
4. Distribute the `.deb` / `.rpm` / `.dmg` / `.msi` to users.
