<div align="center">
  <img src="docs/icon-rounded.png" width="84" height="84" alt="Coach icon" />
  <h1>Coach</h1>
  <p>Personal training splits, bloodwork checklists, and harm-reduction coaching on your phone.</p>

  <p>
    <img src="https://img.shields.io/badge/PWA-Installable-2a2a27?style=flat-square" alt="PWA" />
    <img src="https://img.shields.io/badge/Platform-iOS_%26_Android-2a2a27?style=flat-square" alt="iOS and Android" />
    <img src="https://img.shields.io/github/license/ffakeccel/coach-app?style=flat-square&color=2a2a27" alt="MIT License" />
    <img src="https://img.shields.io/github/last-commit/ffakeccel/coach-app?style=flat-square&color=2a2a27" alt="Last commit" />
  </p>

  <p>
    <a href="https://ffakeccel.github.io/coach-app/">
      <img src="https://img.shields.io/badge/Try_it-ffakeccel.github.io%2Fcoach--app-81b64c?style=for-the-badge" alt="Try Coach" />
    </a>
  </p>

  <br />

  <img src="docs/hero.png" width="100%" alt="Coach app screens on iPhone" />
</div>

<br />

Coach is a single-user mobile PWA designed to live on your Home Screen. Pick from 12 distinct coaching personas, ask questions in English or Turkish (it replies in whichever language you write), and keep everything stored locally on your phone with zero backend servers.

## Coaches

Tap any portrait in the picker to cycle through unrepeated one-liners before starting a thread.

<div align="center">
  <img src="docs/picker-demo.gif" width="240" alt="Coach picker rotating quips" />
</div>

<br />

| | | | |
| :---: | :---: | :---: | :---: |
| <img src="avatars/coach.webp" width="68" alt="Coach" /><br />**Coach**<br /><sub>Original · Balanced & direct</sub> | <img src="avatars/trentwins.webp" width="68" alt="Tren Twins" /><br />**Tren Twins**<br /><sub>Chris & Mike · Bulking & chaos</sub> | <img src="avatars/diago.webp" width="68" alt="Diagofit" /><br />**Diagofit**<br /><sub>Alex Diago · Labs & discipline</sub> | <img src="avatars/philbro.webp" width="68" alt="Phil Bro 20" /><br />**Phil Bro 20**<br /><sub>@philbro20 · PubMed & frame</sub> |
| <img src="avatars/haytren.webp" width="68" alt="Haytren" /><br />**Haytren**<br /><sub>@haytren5.0 · Gear, cars & haircare</sub> | <img src="avatars/lucas.webp" width="68" alt="Lucas" /><br />**Lucas**<br /><sub>@lucasegolifts · Deadpan satire</sub> | <img src="avatars/smaev.webp" width="68" alt="Andrey Smaev" /><br />**Andrey Smaev**<br /><sub>@smaev_official · Raw strength</sub> | <img src="avatars/mpmd.webp" width="68" alt="Derek" /><br />**Derek**<br /><sub>MPMD · Biomarkers & detail</sub> |
| <img src="avatars/steve.webp" width="68" alt="Vigorous Steve" /><br />**Vigorous Steve**<br /><sub>VigorousSteve · Longevity & cardio</sub> | <img src="avatars/mike.webp" width="68" alt="Dr. Mike" /><br />**Dr. Mike**<br /><sub>RP Strength · Hypertrophy & SFR</sub> | <img src="avatars/sam.webp" width="68" alt="Sam Sulek" /><br />**Sam Sulek**<br /><sub>YouTube · Simple splits & carbs</sub> | <img src="avatars/bpedpremed.webp" width="68" alt="bpedpremed" /><br />**bpedpremed**<br /><sub>@bpedpremed2 · Receptor lore</sub> |

## Install on Phone

Open **[ffakeccel.github.io/coach-app](https://ffakeccel.github.io/coach-app/)** on your phone (desktop browsers display a QR code handoff):

| iPhone (Safari) | Android (Chrome) |
| :--- | :--- |
| 1. Open the link in **Safari**.<br>2. Tap **Share** in the bottom toolbar.<br>3. Choose **Add to Home Screen** and tap **Add**. | 1. Open the link in **Chrome**.<br>2. Tap the **⋮** menu (or install banner).<br>3. Tap **Install app** / **Add to Home screen**. |

## Bring Your Own Key

Coach has no backend. Paste a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) on first launch and the browser calls Google's API directly. Your key, chats, and memory notes stay in `localStorage` on your device only. JSON backups from **Settings → Export** omit the API key.

## How Memory Works

A lightweight background pass extracts relevant stats, goals, medications, and lab notes into `localStorage` (up to 500 entries). Critical health and protocol facts are pinned so they carry over when you switch coaches, alongside rolling per-thread summaries.

## Tech Notes

- **Zero runtime dependencies:** Plain HTML, CSS, and vanilla JS compiled into `index.html` by `source/build.py`.
- **Native mobile shell:** Safe-area insets, frosted tab bar, offline status banner, swipe-to-delete threads, `manifest.webmanifest` maskable icons, and 7 iOS `apple-touch-startup-image` splash assets.
- **Free-tier resiliency:** Prioritizes Gemini Flash-Lite models (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite`) with automatic per-model cooldowns on `429`/`503` responses.
- **Local build:** Run `python3 source/build.py` (with source paths in `source/`) if you fork or modify the files under `source/src/`.

## Disclaimer

All responses are AI-generated harm-reduction information, not medical advice. Monitor bloodwork and work with a physician. Every creator persona aside from **Coach** is an unofficial parody with no affiliation to the real creators.
