# Coach

A personal, mobile-first Progressive Web App (PWA) for training splits, bloodwork checklists, and harm-reduction coaching with 12 selectable coaches.

**Live App:** https://ffakeccel.github.io/coach-app/

## Install on Your Phone (Recommended)

Coach is designed for iPhone and Android as a full-screen Home Screen app:

- **iPhone (Safari):**
  1. Open https://ffakeccel.github.io/coach-app/ in **Safari**.
  2. Tap the **Share** button.
  3. Scroll down and tap **Add to Home Screen**, then **Add**.
- **Android (Chrome):**
  1. Open https://ffakeccel.github.io/coach-app/ in **Chrome**.
  2. Tap the **⋮** menu (or the install banner) and choose **Install app** / **Add to Home screen**.

## API Key & Privacy

- Coach runs directly in your browser using **your own free Google Gemini API key** (from [Google AI Studio](https://aistudio.google.com/apikey)).
- Your API key, chat history, and coach notes are stored **only in `localStorage` on your own device** and are never hardcoded or sent anywhere except Google's Gemini API.
- Use **Settings → Export backup / Import backup** to transfer chats and notes between devices (your API key is never included in backups).

## Source

The build script and modular source files live under [`source/`](source/).

## Disclaimer

- Coach is an AI, not a doctor. All responses are AI-generated harm-reduction information, not medical advice. Get regular bloodwork and consult a qualified physician.
- All creator personas other than the default **Coach** are unofficial fan-made parody personas, not affiliated with or endorsed by the real creators.
