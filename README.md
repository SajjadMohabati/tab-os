# TabOS — Apple Liquid Glass Desktop OS for Chrome New Tab

[![License: MIT](https://img.shields.io/badge/License-MIT-sky.svg)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-emerald.svg)](https://developer.chrome.com/docs/extensions/mv3/)
[![Latest Release](https://img.shields.io/github/v/release/SajjadMohabati/tab-os?color=violet)](https://github.com/SajjadMohabati/tab-os/releases/latest)

**Created by [Sajjad Mohabati](https://github.com/SajjadMohabati)**

TabOS transforms your Chrome New Tab into a fast, ultra-lightweight, open-source **Liquid Glass Desktop OS** — complete with a macOS-style magnification Dock, draggable widgets, live 2-way Chrome Bookmarks sync, resizable floating multi-window desktop apps, Chrome Side Panel integration, Triple Calendar (Jalali / Gregorian / Hijri), Speed Test & Network Monitor, and offline Developer Tools.

---

## Features

- **Apple Liquid Glass Engine** — Customizable blur, vibrancy, Fresnel rim glow, live aurora wallpaper, and Dark/Light themes.
- **Hardware-Adaptive Performance Engine (`Auto / Eco / Balanced / Ultra`)** — Automatically detects CPU, RAM, OS, and software GPUs so TabOS stays silky-smooth on both low-end Windows/Linux laptops and high-end workstations.
- **macOS Magnification Dock** — Smooth magnification wave, drag & drop reordering, drag out to unpin, and a dedicated Dock Settings studio.
- **Live 2-Way Chrome Bookmarks Sync** — Direct synchronization with Chrome Bookmarks plus permanent localized `TabOS Tools` & `TabOS Picks` system folders.
- **Multi-Window Desktop OS & Chrome Side Panel** — 8-direction resizable floating windows for native tools (Calculator, Notes, Sticky Notes, Speed Test, DevTools, Calendar, Tabs & History, Folder Tree, Focus Timer) and embedded web apps (e.g. Telegram Web) via right-click menu.
- **Omni Search & AI Switcher** — Instant switching between Google/global/Iranian search engines and AI assistants (Gemini, ChatGPT, Claude, DeepSeek, Perplexity, etc.).
- **Bilingual (English & فارسی)** — Full LTR/RTL support with Triple Calendar (Jalali, Gregorian, Hijri).
- **100% Local & Private** — Zero tracking, zero telemetry. See [Privacy Policy](./PRIVACY_POLICY.md).

---

## Installation

### Option 1: Download Prebuilt Release (Fastest)
1. Download the latest `tab-os-vX.Y.Z.zip` from **[GitHub Releases](https://github.com/SajjadMohabati/tab-os/releases/latest)** and unzip it.
2. Open `chrome://extensions` in Chrome, Edge, Brave, or Arc.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped folder (containing `manifest.json`).
5. Open a new tab (`Cmd+T` / `Ctrl+T`)!

### Option 2: Build from Source
```bash
git clone https://github.com/SajjadMohabati/tab-os.git
cd tab-os
pnpm install
pnpm run build
```
Then load the generated `dist/` folder via `chrome://extensions` → **Load unpacked**.

To package a release `.zip` (for GitHub Releases or Chrome Web Store):
```bash
pnpm run release:zip
```

---

## Tech Stack

- **React 19** + **TypeScript** + **Vite 7**
- **Tailwind CSS v4** + **Radix UI** + **Motion** + **Lucide Icons**
- **Chrome Extension Manifest V3** (`bookmarks`, `tabGroups`, `sidePanel`, `declarativeNetRequest`, `storage`, `favicon`)
- **IndexedDB** & `chrome.storage.local` for zero-latency local persistence

---

## Contributing

Contributions, bug reports, and feature ideas are welcome!
Check out the open **[Issues](https://github.com/SajjadMohabati/tab-os/issues)** to see what's currently on the roadmap, fork the repo, and open a Pull Request.

---

## License

This project is open-source and licensed under the **[MIT License](./LICENSE)** — © 2026 **Sajjad Mohabati**.
