# STOCKVISION 1.0

Interactive competition presentation and empirical record for **STOCKVISION 1.0: Comparative Analysis of Moving Average and Linear Regression Models for Forecasting Indonesian Banking Stock Prices** (BINUS School Semarang).

## Authors
Aushaf Nouval Javas Mardiyanto, Aria Firmansyah Putra Kuntoro, Ibnu Thyra Magani, Rafiif Allaam Gaza Zein, Aloysius River Gunawan, and Aflah Berlian Darmanta.

## Dataset & Verified Scope
- Equities: `BBCA.JK`, `BBRI.JK`, and `BMRI.JK` (Yahoo Finance daily records, `2022-01-03` to `2026-10-30`, `1,156` observations each, `3,468` total).
- Original one-session chronological test (`2025` to `Oct 2026`): `434` targets per stock (`1,302` stock-days).
- Matched-origin horizon extension (`2024-12-30` to `2026-10-02`): `415` origins per stock across `1-`, `5-`, and `20-session` horizons (`3,735` stock-origin-horizon observations).
- Included raw CSV exports live in `public/data/`.

## Tech Stack
- React 19, TypeScript, Vite, Tailwind CSS v4
- GSAP + ScrollTrigger, Framer Motion

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npx tsc --noEmit
npm run build
```
