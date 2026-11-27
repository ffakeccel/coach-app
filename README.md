<a id="top"></a>

<div align="center">
  <img src="docs/icon-rounded.png" width="88" height="88" alt="Coach icon" />
  <h1>Coach</h1>
  <p>Personal training splits, bloodwork checklists, and harm-reduction coaching on your phone.</p>

  <p>
    <img src="https://img.shields.io/badge/PWA-Installable-1f241c?style=flat-square&logo=pwa&logoColor=8ec456&labelColor=161914" alt="PWA" />
    <img src="https://img.shields.io/badge/iOS-Safari-1f241c?style=flat-square&logo=apple&logoColor=e5e7eb&labelColor=161914" alt="iOS Safari" />
    <img src="https://img.shields.io/badge/Android-Chrome-1f241c?style=flat-square&logo=android&logoColor=8ec456&labelColor=161914" alt="Android Chrome" />
    <img src="https://img.shields.io/badge/Engine-Gemini_API-1f241c?style=flat-square&logo=googlegemini&logoColor=8ec456&labelColor=161914" alt="Google Gemini API" />
    <img src="https://img.shields.io/github/license/ffakeccel/coach-app?style=flat-square&color=1f241c&labelColor=161914" alt="MIT License" />
    <img src="https://img.shields.io/github/last-commit/ffakeccel/coach-app?style=flat-square&color=5f8d33&labelColor=161914" alt="Last commit" />
  </p>

  <p>
    <a href="https://ffakeccel.github.io/coach-app/">
      <img src="docs/try-button.png" width="212" alt="Try Coach Live" />
    </a>
  </p>

  <br />

  <img src="docs/hero.png" width="100%" alt="Coach app screens on iPhone" />
</div>

<br />

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/ic-coaches.png" width="38" alt="Coaches" /><br />
      <strong>12 Coaches</strong><br />
      <sub>Distinct parody personas with rotating one-liners and bilingual English / Turkish replies.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/ic-memory.png" width="38" alt="On-device memory" /><br />
      <strong>On-Device Memory</strong><br />
      <sub>Extracts stats, meds, and lab notes locally so important context stays across threads.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/ic-key.png" width="38" alt="Bring your own key" /><br />
      <strong>Bring Your Own Key</strong><br />
      <sub>Runs directly against your free Gemini API key with zero backend or server storage.</sub>
    </td>
  </tr>
</table>

<br />

## Coaches

Tap any portrait in the picker to cycle through unrepeated quips before opening a thread.

<div align="center">
  <img src="docs/picker-demo.gif" width="236" alt="Coach picker rotating quips" />
</div>

<br />

| | | | |
| :---: | :---: | :---: | :---: |
| <img src="avatars/coach.webp" width="66" alt="Coach" /><br />**Coach**<br /><sub>Original · Balanced & direct</sub> | <img src="avatars/trentwins.webp" width="66" alt="Tren Twins" /><br />**Tren Twins**<br /><sub>Chris & Mike · Bulking & chaos</sub> | <img src="avatars/diago.webp" width="66" alt="Diagofit" /><br />**Diagofit**<br /><sub>Alex Diago · Labs & discipline</sub> | <img src="avatars/philbro.webp" width="66" alt="Phil Bro 20" /><br />**Phil Bro 20**<br /><sub>@philbro20 · PubMed & frame</sub> |
| <img src="avatars/haytren.webp" width="66" alt="Haytren" /><br />**Haytren**<br /><sub>@haytren5.0 · Gear, cars & haircare</sub> | <img src="avatars/lucas.webp" width="66" alt="Lucas" /><br />**Lucas**<br /><sub>@lucasegolifts · Deadpan satire</sub> | <img src="avatars/smaev.webp" width="66" alt="Andrey Smaev" /><br />**Andrey Smaev**<br /><sub>@smaev_official · Raw strength</sub> | <img src="avatars/mpmd.webp" width="66" alt="Derek" /><br />**Derek**<br /><sub>MPMD · Biomarkers & detail</sub> |
| <img src="avatars/steve.webp" width="66" alt="Vigorous Steve" /><br />**Vigorous Steve**<br /><sub>VigorousSteve · Longevity & cardio</sub> | <img src="avatars/mike.webp" width="66" alt="Dr. Mike" /><br />**Dr. Mike**<br /><sub>RP Strength · Hypertrophy & SFR</sub> | <img src="avatars/sam.webp" width="66" alt="Sam Sulek" /><br />**Sam Sulek**<br /><sub>YouTube · Simple splits & carbs</sub> | <img src="avatars/bpedpremed.webp" width="66" alt="bpedpremed" /><br />**bpedpremed**<br /><sub>@bpedpremed2 · Receptor lore</sub> |

## Install on Phone

Open **[ffakeccel.github.io/coach-app](https://ffakeccel.github.io/coach-app/)** on your phone (desktop browsers show a QR handoff):

| iPhone (Safari) | Android (Chrome) |
| :--- | :--- |
| 1. Open the link in **Safari**.<br>2. Tap **Share** in the bottom bar.<br>3. Choose **Add to Home Screen** and tap **Add**. | 1. Open the link in **Chrome**.<br>2. Tap the **⋮** menu (or install prompt).<br>3. Tap **Install app** / **Add to Home screen**. |

On first launch, paste a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). Your key stays strictly in `localStorage` on your device and is omitted from **Settings → Export** backups.

## Architecture & Notes

<details>
<summary><strong>How local memory works</strong></summary>
<br />
A throttled background pass extracts training goals, cycle history, medications, and lab notes into <code>localStorage</code> (up to 500 facts). Critical health and protocol notes are pinned so they follow you across coach switches, alongside rolling per-thread summaries.
</details>

<details>
<summary><strong>Tech notes &amp; local build</strong></summary>
<br />

- **Zero runtime dependencies:** Plain HTML, CSS, and vanilla JS compiled into `index.html` by `source/build.py`.
- **Native mobile shell:** Safe-area insets, frosted tab bar, offline status banner, swipe-to-delete threads, `manifest.webmanifest` maskable icons, and 7 iOS `apple-touch-startup-image` splash screens.
- **Free-tier resiliency:** Prioritizes Gemini Flash-Lite models (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite`) with automatic per-model cooldowns on `429`/`503` responses.
- **Local rebuild:** Run `python3 source/build.py` after editing files under `source/src/`.

</details>

<details>
<summary><strong>Disclaimer</strong></summary>
<br />
All responses are AI-generated harm-reduction information, not medical advice. Monitor bloodwork regularly and consult a qualified physician. Every creator persona aside from <strong>Coach</strong> is an unofficial parody with no affiliation to the real creators.
</details>

---

<div align="center">
  <sub>Built for mobile Home Screens · MIT Licensed · <a href="#top">Back to top ↑</a></sub>
</div>
