# NANA Sanctuary — Desktop App (Windows x64) & Web Player

A purple-minimalist **NANA** desktop app (Windows x64 `.exe`) and web player for watching your own local **NANA** anime episodes and reading your own **NANA** manga chapters/volumes.

> **Bring Your Own Media:** This repository does not include or stream copyrighted anime or manga files. Put your own episode or manga files into the `Episodes` and `Manga` folders next to the `.exe`, or drag and drop them into the app.

## Get the Real Windows x64 `.exe` via GitHub (No Installs Needed)

1. Create a new repository on GitHub and upload everything in this folder (including `.github/`, `build/`, `js/`, `styles/`, `main.js`, `preload.js`, `package.json`, `index.html`).
2. Open the **Actions** tab in your GitHub repository.
3. Click the **Build Windows x64 EXE** workflow run (it starts automatically when you upload).
4. Once it finishes (~2 minutes), scroll down to **Artifacts** and download **`nana-sanctuary-win-x64`** — inside you will get both:
   - The **portable x64 `.exe`** (runs directly without installing)
   - The **x64 Setup `.exe`** installer

## Using the Desktop `.exe`

When you launch `NANA Sanctuary`:
- It creates an **`Episodes`** folder and a **`Manga`** folder right next to the `.exe`.
- Drop your `.mp4` / `.mkv` / `.webm` episodes and matching `.srt` / `.vtt` subtitles into `Episodes/` and they load automatically every time you open the app.
- Drop your `.cbz` / `.zip` / `.pdf` volumes or chapter image folders into `Manga/` and they load automatically.

## Features

- **Anime Player:** Resume timestamps, watched progress (`0 / 47 watched`), auto-play next episode, playback speed, `.srt`/`.vtt` subtitles, and keyboard shortcuts (`Space`, `J`/`L`, `P`/`N`, `M`, `F`, `Z`).
- **Manga Reader:** Supports chapter image folders, `.cbz`/`.zip`, and `.pdf` with Single Page, Double Spread, Vertical Long-Strip, RTL/LTR direction, and Fit Height/Width/Original modes.
- **Customizable Minimalist Theme:** Default **Nana Purple** minimalist look plus presets (*Midnight Violet*, *Sakura Plum*, *Black Stones*, *Daylight*), custom colors, Frosted Glass vs. Flat surface, density, typography, corner radius, wallpaper upload, Zen mode, and JSON theme export/import.

## Build Locally (Optional)

If you have Node.js 20+ installed locally:

```bash
npm install
npm run start      # Run the desktop app
npm run build:win  # Build Windows x64 .exe into dist/
```
