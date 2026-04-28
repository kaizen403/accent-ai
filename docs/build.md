# Building AccentAI desktop binaries

The desktop app bundles a Rust binary + a static Next.js build. Builds are
unsigned in v1 — users will see "Unidentified Developer" warnings (workarounds
in the README).

## Prerequisites for any build

- Node 20+, pnpm 10+, Rust 1.80+
- The backend API URL you intend to ship with — passed via `NEXT_PUBLIC_API_URL`

The env var `NEXT_PUBLIC_API_URL` is baked into the static Next.js export at
build time. If omitted, it defaults to `http://localhost:3001`.

## Linux

System packages (Debian / Ubuntu):

```bash
sudo apt install -y libwebkit2gtk-4.1-dev libsoup-3.0-dev libgtk-3-dev \
  libayatana-appindicator3-dev librsvg2-dev build-essential
```

System packages (Arch / Manjaro / EndeavourOS):

```bash
sudo pacman -S --needed webkit2gtk-4.1 libsoup3 librsvg base-devel
```

Build:

```bash
NEXT_PUBLIC_API_URL=https://api.your-domain.com pnpm build:desktop
```

Outputs:

- `apps/desktop/src-tauri/target/release/bundle/deb/AccentAI_0.1.0_amd64.deb`
- `apps/desktop/src-tauri/target/release/bundle/rpm/AccentAI-0.1.0-1.x86_64.rpm`
- `apps/desktop/src-tauri/target/release/bundle/appimage/AccentAI_0.1.0_amd64.AppImage`

> **Note**: AppImage bundling requires `linuxdeploy` which Tauri downloads
> automatically. If it fails (e.g. FUSE not available), the `.deb` and `.rpm`
> will still be produced. Install `fuse2` or `fuse3` and retry if you need
> AppImage output.

## macOS

Run on a Mac. Install Xcode CLT (`xcode-select --install`).

```bash
NEXT_PUBLIC_API_URL=https://api.your-domain.com pnpm build:desktop
```

Outputs:

- `apps/desktop/src-tauri/target/release/bundle/dmg/AccentAI_0.1.0_aarch64.dmg`
- `apps/desktop/src-tauri/target/release/bundle/macos/AccentAI.app`

For Apple Silicon + Intel universal binary:

```bash
rustup target add x86_64-apple-darwin
pnpm --filter @accent-ai/desktop exec tauri build --target universal-apple-darwin
```

## Windows

Run on Windows. Install:

- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (or Visual Studio with C++ workload)
- WebView2 (pre-installed on Win 11; auto-bootstrapped by Tauri on Win 10)

```powershell
$env:NEXT_PUBLIC_API_URL = "https://api.your-domain.com"
pnpm build:desktop
```

Output:

- `apps/desktop/src-tauri/target/release/bundle/msi/AccentAI_0.1.0_x64_en-US.msi`
- `apps/desktop/src-tauri/target/release/bundle/nsis/AccentAI_0.1.0_x64-setup.exe`

## Debug builds

Debug builds compile faster and include dev tools:

```bash
NEXT_PUBLIC_API_URL=http://localhost:3001 pnpm build:desktop:debug
```

## Cross-platform builds

Tauri does not officially support cross-compilation. Build each target on its
native OS, or use a CI matrix:

```yaml
# .github/workflows/release.yml (example — not wired up)
name: Release
on:
  push:
    tags: ["v*"]

jobs:
  build:
    strategy:
      matrix:
        include:
          - os: ubuntu-22.04
            target: x86_64-unknown-linux-gnu
          - os: macos-latest
            target: aarch64-apple-darwin
          - os: windows-latest
            target: x86_64-pc-windows-msvc
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - uses: dtolnay/rust-toolchain@stable
      - name: Install Linux deps
        if: runner.os == 'Linux'
        run: |
          sudo apt update
          sudo apt install -y libwebkit2gtk-4.1-dev libsoup-3.0-dev \
            libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
      - run: pnpm install
      - run: pnpm build:desktop
        env:
          NEXT_PUBLIC_API_URL: ${{ vars.API_URL }}
      - uses: actions/upload-artifact@v4
        with:
          name: binaries-${{ matrix.os }}
          path: apps/desktop/src-tauri/target/release/bundle/**/*
```
