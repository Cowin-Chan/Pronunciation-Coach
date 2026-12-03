# Parle — Language Pronunciation Coach (PWA)

A personal, mobile-first language pronunciation coach built with **Next.js (App Router)**, **React**, **Tailwind CSS**, and **Gemini (`gemini-2.5-flash`)**. Designed to be added to an iPhone Home Screen via Safari and hosted for free on Vercel.

## Features

- **Extensible Language Selector:** Starts with **French (`fr-FR`)** and a clean registry (`src/lib/languages.ts`) ready for additional languages.
- **Curated French Deck + Custom Words:** 16 starter words targeting tricky French sounds (*French R*, *u vs ou*, *nasal vowels*, *silent endings*) plus custom word input for any French word or phrase.
- **Native Audio Reference:** One-tap **Listen** and **Slow** playback using Web Speech Synthesis (`fr-FR`).
- **iOS Safari-Safe Voice Recorder:** Thumb-friendly Tap-to-Record / Stop button with live timer, automatic `audio/mp4` (iOS) / `audio/webm` (desktop) MIME detection, and clean microphone track teardown.
- **Structured Gemini Feedback:** Server-side `/api/evaluate` route calls `gemini-2.5-flash` and returns a `0–100` score, rating (`Native-like` / `Clear` / `Needs Practice` / `Unclear`), what was heard, strengths, and 2–3 concrete mouth/tongue/lip tips.
- **Optional Personal PIN Gate:** Set `APP_PIN` in your environment variables to require a PIN (stored in `localStorage`) before calling `/api/evaluate`.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and add your free-tier Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```bash
   cp .env.example .env.local
   ```
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   APP_PIN=1234 # optional — leave empty to disable the PIN gate
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Free Deployment on Vercel

1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository (Next.js is auto-detected with zero config).
3. In **Environment Variables**, add:
   - `GEMINI_API_KEY` — your Google AI Studio key.
   - `APP_PIN` *(optional, recommended for public URLs)* — a personal PIN so only you can use your Gemini quota.
4. Click **Deploy**.

## Add to iPhone Home Screen (iOS Safari)

1. Open your deployed Vercel HTTPS URL in **Safari** on your iPhone (HTTPS is required by iOS for microphone access).
2. Tap the **Share** button (square with upward arrow).
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.
4. Launch **Parle** from your Home Screen for the full-screen standalone PWA experience.
