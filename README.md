# Roohi Hub

Roohi Hub is a React single-page application for prayer times, Qibla direction,
Quran reading and recitation, the 99 Names, daily duas and azkar, tasbeeh, and
saved items. Section navigation uses React Router DOM; the original visual
design is in `src/App.css`.

## Run locally

```sh
npm install
npm run dev
```

## Validate

```sh
npm run lint
npm run build
```

Prayer, Hijri date, Qibla geocoding, Quran content, and audio use their existing
public APIs. Favorites, azkar checks, theme preference, and tasbeeh progress are
stored in this browser.
