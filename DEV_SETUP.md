# AccentAI — Development Setup

## Prerequisites

- **Node.js** ≥ 20 (tested with v24.12.0)
- **pnpm** ≥ 10 (`corepack enable && corepack prepare pnpm@latest --activate`)
- **Rust** ≥ 1.75 (for Tauri desktop builds)
- **Linux system dependencies** (for Tauri):
  - `webkit2gtk-4.1`, `javascriptcoregtk-4.1`, `libsoup-3.0`
  - On Arch: `sudo pacman -S webkit2gtk-4.1 libsoup3`
  - On Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev libjavascriptcoregtk-4.1-dev libsoup-3.0-dev`

## Getting Started

```bash
pnpm install
cp .env.example .env
```

## Running Development

```bash
# All packages concurrently:
pnpm dev

# Individual packages:
pnpm --filter @accent-ai/api dev       # API on :3001
pnpm --filter @accent-ai/desktop dev   # Next.js on :3000

# Tauri desktop app (requires Rust):
pnpm --filter @accent-ai/desktop tauri:dev
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Run all services concurrently |
| `pnpm build` | Build all packages |
| `pnpm typecheck` | TypeScript check all packages |
| `pnpm lint` | Lint all packages |
| `pnpm test` | Run tests across all packages |

## Project Structure

- `apps/desktop` — Tauri 2 + Next.js 15 (static export) desktop app
- `apps/api` — Fastify backend (port 3001)
- `packages/shared` — Shared TypeScript types and Zod schemas

## Environment Variables

See `.env.example`. Key variables:
- `ELEVENLABS_API_KEY` — Required for TTS features
- `NEXT_PUBLIC_API_URL` — API base URL (default: http://localhost:3001)
