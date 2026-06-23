# LinkedOut

> Tune out the LinkedIn feed and stay focused.

A tiny Chrome extension that hides the LinkedIn home feed so you stop
doom-scrolling. In its place it shows a calm focus card with a fresh
motivational (and shamelessly punny) quote every time you land on the feed.

One toggle. That's it.

## Demo

![LinkedOut in action — clicking the toolbar icon instantly swaps the feed for a focus card](screenshots/demo.gif)

## Screenshots

The home feed, replaced with a focus card and a random quote:

![The blocked feed, showing a focus card with a motivational quote](screenshots/focus-card.png)

The popup — one toggle, a 5-minute snooze, and your time reclaimed:

![The extension popup](screenshots/popup.png)

## What it does

- Replaces the main infinite-scroll feed with a "stay focused" card
- Shows a random quote from a built-in list of 200 (rotates on every load)
- Matches LinkedIn's light/dark theme automatically — the card blends in
- Shows the time you've reclaimed (see below)
- **Snooze**: a low-key "peek at the feed for 5 min" link (on the card and in
  the popup) that temporarily unblocks, then re-blocks itself automatically
- Leaves the rest of LinkedIn fully usable — profile, jobs, messaging, search
- One on/off toggle in the toolbar popup

Settings sync across your Chrome profile; the time-reclaimed estimate and snooze
are stored locally.

### How "time reclaimed" is calculated

It's a deliberate estimate, not a stopwatch: each time you land on the blocked
feed banks `MINUTES_PER_DODGE` (6 minutes, roughly an average scroll session).
Tweak the constant in `content.js` to taste.

## Install (load unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this folder (`linkedout`).
4. Pin the extension (puzzle-piece menu → pin).
5. Open or refresh [linkedin.com/feed](https://www.linkedin.com/feed/) — the feed is gone.

Works in any Chromium browser (Chrome, Edge, Brave, Arc) the same way.

## Privacy

No data ever leaves your browser. There are no analytics, no network requests,
and no accounts. Your toggle state syncs via Chrome's built-in sync; the
time-reclaimed estimate and snooze timer are stored locally.

## Build a shareable zip

```bash
zip -r linkedout.zip . -x ".git/*" ".gitignore" "*.zip" "*.DS_Store" "screenshots/*"
```

Send that zip to anyone — they unzip it and load it unpacked with the steps
above. (The same zip is what you'd upload to the Chrome Web Store.)

## How it works

LinkedIn ships obfuscated, frequently-changing CSS class names, so instead of
relying on them, the feed is hidden **structurally**: on the home feed,
`content.js` clears every child of the center column and injects the focus card.
This keeps working even when LinkedIn renames its classes, and never touches the
sidebars. `content.css` is just a fast instant-hide backup.

Want more quotes? Add strings to the `LFB_QUOTES` array in `quotes.js`.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3 config |
| `content.js` | Hides the feed + injects the focus card |
| `content.css` | Fast instant-hide backup rules |
| `quotes.js` | The list of 200 quotes |
| `popup.html` / `popup.css` / `popup.js` | The toggle UI |
| `icons/` | Extension icons (16/32/48/128) |
