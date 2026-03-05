# Capsule Wardrobe — macOS App

## Requirements
- Node.js 18+ — download from https://nodejs.org if you don't have it
- Run `node --version` in Terminal to check

## Build steps (one time only)

Open Terminal, navigate to this folder, then run:

```bash
# 1. Install dependencies (~1 min)
npm install

# 2. Build the app and package it as a .app
npm run dist
```

Your app will appear at:
```
release/mac/Capsule Wardrobe.app
```

Drag it to your **Applications** folder and launch it like any other app.

---

## Optional: Run in dev mode (live preview)

```bash
npm run dev
```

This opens the app in a window with hot-reload — useful if you ever want to tweak anything.
