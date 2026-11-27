# Coach

A personal, mobile-first Progressive Web App (PWA) for training splits, bloodwork checklists, and harm-reduction coaching—built for iOS and Android Home Screen installation.

**Open App:** https://ffakeccel.github.io/coach-app/

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/picker.png" width="240" alt="Coach Picker" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/chat.png" width="240" alt="Chat View" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/settings.png" width="240" alt="Settings" />
</p>

## Highlights

- **12 Selectable Coaches:** Baseline `Coach` plus 11 creator-inspired parody personas with distinct voices, rotating speech-bubble quips, and publicly sourced stats/history.
- **Persistent Cross-Coach Memory:** Automatically extracts and pins important health, medication, bloodwork, and training facts locally across conversations.
- **Native Mobile Feel:** iOS splash screens (`apple-touch-startup-image`), safe-area insets, frosted navigation bars, offline status banner, swipe-to-delete chat history, and zero external server dependencies.
- **Bilingual Support:** English UI with automatic replies in Turkish (or any language you write in).
- **Smart Free-Tier Routing:** Prioritizes high-quota Gemini Flash-Lite models with automatic cooldown tracking and silent failover.

## Install on Your Phone

Coach is designed to run full-screen from your Home Screen:

### iPhone (Safari)
1. Open **[ffakeccel.github.io/coach-app](https://ffakeccel.github.io/coach-app/)** in **Safari**.
2. Tap the **Share** button in the bottom bar.
3. Scroll down and tap **Add to Home Screen**, then tap **Add**.

### Android (Chrome)
1. Open **[ffakeccel.github.io/coach-app](https://ffakeccel.github.io/coach-app/)** in **Chrome**.
2. Tap the **⋮** menu (or the install prompt) and select **Install app** / **Add to Home screen**.

## Privacy & API Key

- Coach runs 100% client-side in your browser using **your own free Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey).
- Your API key, chat history, and remembered coach notes stay **exclusively in `localStorage` on your device** and are never sent anywhere other than Google's Gemini API.
- Use **Settings → Export / Import** to back up or move conversations and notes (your API key is never included in exported files).

## Source

The build script (`source/build.py`) and modular source files live in [`source/`](source/).

## Disclaimer

- **Not Medical Advice:** Coach is an AI, not a physician. All responses are AI-generated harm-reduction information. Always monitor bloodwork and consult a qualified doctor.
- **Parody Personas:** All creator personas other than the baseline **Coach** are unofficial fan-made parodies, not affiliated with or endorsed by the real creators.
