# AccentAI - Implementation Plan

## Project Overview
A desktop application using Tauri 2.x and Next.js 15 that records user speech and converts it to various accents using ElevenLabs Speech-to-Speech API, with a Node.js (Fastify) backend proxy.

## Tech Stack
- **Shell**: Tauri 2.0 (Rust)
- **Frontend**: Next.js 15 (Static Export), Tailwind CSS, shadcn/ui
- **Backend**: Node.js 20, TypeScript, Fastify (Proxy to ElevenLabs)
- **Speech Engine**: ElevenLabs Speech-to-Speech (`eleven_multilingual_sts_v2`)
- **State/Audio**: Zustand, WaveSurfer.js, browser MediaRecorder (WebM/Opus)

## Implementation Phases

### Phase 0: Bootstrap
- [ ] Initialize pnpm monorepo workspace
- [ ] Setup `apps/desktop` (Tauri 2 + Next.js 15 scaffold)
- [ ] Setup `apps/api` (Node.js + Fastify + TypeScript scaffold)
- [ ] Configure `pnpm dev` for concurrent development
- [ ] Verify baseline communication (Frontend -> Backend /health)

### Phase 1: Voice Curation & Backend API
- [ ] Configure ElevenLabs API client with provided key
- [ ] Script to curate voices: fetch British, American, Australian, Indian voice IDs
- [ ] Implement `GET /api/voices` (returns whitelist of curated voices)
- [ ] Implement `POST /api/convert` (multipart/form-data audio upload + S2S proxy)
- [ ] Test conversion end-to-end via curl/insomnia

### Phase 2: Frontend Recording & UI
- [ ] Configure Next.js static export for Tauri compatibility
- [ ] Implement `Recorder` component using browser MediaRecorder
- [ ] Implement live waveform visualization during recording
- [ ] Add `entitlements.plist` and `Info.plist` for macOS microphone access
- [ ] Verify recording works inside Tauri window

### Phase 3: Conversion Integration
- [ ] Build Accent Picker UI (British, American, Australian, Indian)
- [ ] Connect "Convert" button to backend API
- [ ] Implement `Player` component with WaveSurfer.js side-by-side (Original vs Converted)
- [ ] Handle loading states, progress bars, and error toasts

### Phase 4: Native Features & Polish
- [ ] Implement "Save as MP3" via Tauri native save dialog
- [ ] Add local conversion history (localStorage + persistent blobs)
- [ ] Polish UI theme (Dark/Gold "AccentAI" style)
- [ ] Final multi-platform testing (macOS, Windows, Linux)

### Phase 5: Deployment
- [ ] Dockerize backend for user VPS deployment
- [ ] Setup production environment variables
- [ ] Build distributable binaries (DMG, MSI, AppImage)

## Success Criteria
- [ ] User can record voice in Tauri app
- [ ] Conversion returns clearly accented audio (British/American/Aussie/Indian)
- [ ] App is stable and passes diagnostics on all targets
- [ ] Backend is securely hosted on user VPS
