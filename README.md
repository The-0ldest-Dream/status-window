# Status Window

A dark, modern progress recorder. Track five attributes, daily quests, a weekly routine, running streaks and a rank
that climbs from **E to SSS** — all stored locally in the browser. No build step, no dependencies, no server.

## Features
- **Stats & points** – Strength, Wealth, Skills, Knowledge, Agility. Everything starts at 0; points are earned by doing things.
- **Daily quests** – name, target, unit, category and optional crimson *Boss* quests. A stat-name category feeds that stat directly
  (and logs an entry for Wealth / Skills / Knowledge); anything else earns a general point. "Run"/"jog" quests feed Agility.
- **Weekly routine** – different tasks per weekday with the same options; only today's tasks can be completed.
- **Rank system** – all five stats at 100 ranks you up; the pentagon clears so you can climb again. SS and above glow crimson.
- **Progress** – total-stats chart, monthly recap, 14-day running chart and a full-year calendar.
- **Streaks & penalty** – missing a day starts a 4-hour penalty countdown.
- **Growth Tree** – interactive artwork with tappable regions.
- **Backup** – export / import JSON (also imports backups from the earlier single-file version).
- **Appearance** – *Darkness* (blue) or *Light · Divine* (gold), both on a black interface. Optional ambient music.
- **Installable (PWA)** – shows as **System** with its own icon; works offline once visited.

## Run it
Just open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000     # then visit http://localhost:8000
```

## Deploy to GitHub Pages
1. Push this folder's contents to a repository (the files must be at the repo root, next to `index.html`).
2. **Settings → Pages → Build and deployment → Deploy from a branch**, pick `main` and `/ (root)`.
3. After a minute the site is live at `https://<user>.github.io/<repo>/`. Browsers then offer **Install**.

All paths are relative, so it works from a sub-path. When you change files, bump `VERSION` in `sw.js` so installed copies update.

## Structure
```
index.html              page shell + icon sprite
manifest.webmanifest    install metadata (name "Status Window", short name "System")
sw.js                   offline cache
css/   base.css         tokens, layout, splash          components.css  buttons, forms, rows, charts   views.css  screens
js/    util.js          dates (local midnight), helpers
       store.js         profiles, persistence, import/export
       audio.js         synthesized sound effects + ambient music
       charts.js        radar, line chart, calendar heatmap (SVG)
       game.js          all rules: points, ranks, quests, routine, daily rollover
       ui.js            router, modals, overlays, every action
       views.js         screens
       app.js           boot
assets/ tree.webp, icons/
tools/build-preview.py  bundles everything into one HTML file (dist/) for quick previews
```

## Customising
- **Colours** – CSS variables at the top of `css/base.css` (`--accent`, `--accent-2`, ...).
- **Background music** – replace the body of `startMusic()` in `js/audio.js` with an `<audio loop>` element.
- **Tree artwork** – replace `assets/tree.webp`; hotspot positions live in `HOTSPOTS` in `js/views.js`.
- **Default quests / ranks** – `defaultQuests()` in `js/store.js`, `G.RANKS` in `js/game.js`.

## Data
Saves live in `localStorage` (one per name + age). Clear them from **Settings → Erase**, or export a backup first.
