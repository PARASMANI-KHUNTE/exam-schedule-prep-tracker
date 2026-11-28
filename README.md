# Exam Schedule & Prep Tracker

A React single-page app built with Vite and Tailwind CSS.

## Run locally

```sh
npm install
npm run dev
```

Vite prints the local URL after startup. Create a production build with `npm run build`.

## Saved data

Progress is stored in this browser origin's `localStorage` under `exam_prep_tracker_dec2026_v3`. It stays on this device and browser profile; no backend or cloud storage is used. Browser storage is isolated by origin, so data from opening the previous HTML directly as a `file://` page will not automatically appear on the Vite `localhost` origin.
