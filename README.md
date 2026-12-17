# Roohi Hub

Roohi Hub is a responsive, multi-page React application for prayer times,
Qibla direction, Quran reading and recitation, the 99 Names, daily duas and
azkar, tasbeeh, and saved items. The existing emerald-and-gold design and
browser-stored personal data are preserved.

## Pages

- `/` — Welcome and links to the available tools
- `/prayer` — Prayer schedule, location, and calculation settings
- `/qibla` — Qibla direction and compass
- `/quran` — Quran reading, translations, and recitation
- `/names` — Searchable 99 Names of Allah
- `/duas-azkar` — Daily duas and morning/evening azkar
- `/tasbeeh` — Dhikr counter and personal target
- `/saved` — Bookmarked items
- `/about` — About Roohi Hub

Shared components are in `src/components`, page components are in `src/pages`,
and the feature interactions remain in `src/useMuslimDailyFeatures.js`. React
Router DOM handles navigation and `public/_redirects` enables direct route
loads and refreshes on Netlify.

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
