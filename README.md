<p align="center"><b>English</b> · <a href="README.es.md">Español</a></p>

# WidWatch ⏰

Lightweight, open-source Windows desktop clock, Pomodoro & local weather widget with **Dot Matrix** and **community-made themes**.

![Theme Gallery, Weather and Pomodoro Mode](docs/galeria-en.png)

## Features

- **Frameless, transparent window** you can drag anywhere on your desktop (remembers its position).
- **Integrated local weather (zero API keys)**: automatically detects your city/location and fetches current conditions plus daily high/low from Open-Meteo every 15 minutes, styled natively inside every clock theme (toggleable with `°C / °F` and manual refresh from **Weather**).
- **Integrated `Clock | Pomodoro` tab**: switch modes in one click — edit focus, short break, long break, and cycle counts; use quick presets (`25/5`, `50/10`, `45/15`, `15/3`) or adjust live (`±1m` / `±5m`); add a focus task note, track daily Pomodoros, and play a synthesized chime when a phase ends.
- **Dot Matrix LED aesthetic (default)**: 5×7 LED dots with crisp white hours & seconds and red minutes, shared across Clock, Weather, and Pomodoro modes.
- **Three window layers**: **Normal**, **Always on top**, or **Pin to desktop** (behaves like a true desktop widget).
- **Click-through lock**: clicks pass right through the widget so it never gets in your way.
- **System tray & right-click menu**: switch themes, scale (`50–200 %`), 24-hour format, seconds, **Weather (`°C / °F`)**, **Language (`English` / `Español`, auto-detected from your OS)**, and start with Windows.
- Respects Windows **"Show animations"** preference.
- Weighs only a few MB thanks to [Tauri 2](https://tauri.app) (uses Windows' built-in WebView2).

### Included themes

| Theme | Highlights |
|---|---|
| **Dot Matrix** *(default)* | 5×7 LED dot digits with white hours & seconds, red minutes, and an integrated LED weather row. |
| **Minimal Digital** | Pulsing colon, localized date below. Great starting point to copy. |
| **Classic Analog** | SVG dial with a smooth 60 fps sweeping second hand. |
| **Flip Clock** | Split-flap cards with 3D flip animation. |
| **Word Clock** | Tells time naturally in English or Spanish (*"It's a quarter past three"* / *«Son las tres y cuarto»*). |
| **Retro Ana-Digi** | 1980s wristwatch: analog hands, ticking quartz second hand, and hover-lit 7-segment LCD. |

## Install

Download the `.exe` or `.msi` installer from [Releases](../../releases).

## Development

Requirements: [Node.js 20+](https://nodejs.org), [Rust](https://rustup.rs), and the [Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/) (Microsoft C++ Build Tools and WebView2).

```bash
npm install
npm run dev        # opens the widget with hot reload
npm run build      # builds the installer in src-tauri/target/release/bundle/
```

**Just want to design a theme?** No Rust needed:

```bash
npm install
npm run preview    # open http://localhost:5173/gallery.html
```

## Project structure

```
src/                     ← all visuals (plain HTML/CSS/JS, no bundler)
  host.js                ← loads themes, drives ticks, dragging & tabs
  pomodoro.js            ← Pomodoro timer, dot-matrix display & time editor
  weather.js             ← auto IP geolocation + Open-Meteo weather service
  i18n.js                ← English / Spanish translations & OS language detection
  gallery.html           ← interactive preview of all themes, weather & Pomodoro
  themes/
    themes.json          ← active themes list
    dotmatrix/  digital/  analog/  flip/  text/  anadigi/
    _plantilla/          ← starter template for new themes
src-tauri/               ← Rust core
  src/lib.rs             ← window, system tray, localized menu, commands
  src/settings.rs        ← settings persisted in %APPDATA%
```

## Contributing

New themes are the easiest way to contribute! Read [CONTRIBUTING.md](CONTRIBUTING.md) — creating one takes ~10 minutes.

### Roadmap

- [x] Pomodoro timer & customizable intervals
- [x] Interface & theme localization (`English` / `Español`)
- [ ] Load user themes from a local folder without recompiling
- [ ] Per-theme options (colors, fonts) defined in `manifest.json`
- [ ] Multiple simultaneous clocks (e.g. different time zones)
- [ ] Alarms and custom countdowns

## License

[MIT](LICENSE) © Ángel Velasco Arjona and contributors.
