// LinkedIn Feed Blocker — content script
//
// One job: hide the home feed and replace it with a calm focus card + a random
// quote (styled to match LinkedIn's light/dark theme), and bank a rough estimate
// of the time you save by not doomscrolling.
//
// LinkedIn's class names are hashed and change constantly, so the feed is hidden
// structurally — every child of the center column except our card — which keeps
// working regardless of class renames and never touches the sidebars.

const DEFAULTS = { enabled: true };

// Minutes an average LinkedIn scroll session would have eaten — banked each time
// you land on the (blocked) feed instead of scrolling.
const MINUTES_PER_DODGE = 6;

// How long a "peek" lasts before the feed re-blocks itself.
const SNOOZE_MINUTES = 5;

let settings = { ...DEFAULTS };
let stats = { minutesSaved: 0 };
let statsReady = false;
let snoozeUntil = 0;
let snoozeTimer = null;

function isSnoozed() {
  return snoozeUntil && Date.now() < snoozeUntil;
}

function blocking() {
  return settings.enabled !== false && !isSnoozed();
}

function isHomeFeed() {
  const p = location.pathname;
  return p === "/" || p === "/feed/" || p === "/feed";
}

function setSnooze(minutes) {
  snoozeUntil = Date.now() + minutes * 60000;
  // Reload so LinkedIn renders the feed fresh — un-hiding the container we hid
  // at document_start would otherwise reveal an empty, never-populated feed.
  chrome.storage.local.set({ lfbSnoozeUntil: snoozeUntil }, () => {
    location.reload();
  });
}

// Re-block automatically the moment the snooze window ends.
function scheduleSnoozeTimer() {
  if (snoozeTimer) {
    clearTimeout(snoozeTimer);
    snoozeTimer = null;
  }
  if (isSnoozed()) {
    snoozeTimer = setTimeout(() => {
      snoozeTimer = null;
      refresh();
    }, snoozeUntil - Date.now() + 250);
  }
}

function hide(el) {
  if (!el || el.dataset.lfbHidden) return;
  el.dataset.lfbHidden = "1";
  el.style.setProperty("display", "none", "important");
}

function restoreAll() {
  for (const el of document.querySelectorAll("[data-lfb-hidden]")) {
    if (el.classList.contains("lfb-focus-card")) continue;
    el.style.removeProperty("display");
    delete el.dataset.lfbHidden;
  }
}

// Match LinkedIn's theme: prefer its own dark-theme markers, fall back to the
// luminance of the page background.
function isDarkTheme() {
  const root = document.documentElement;
  if (/theme--dark|--dark\b|dark-theme/.test(root.className || "")) return true;
  const dt = root.getAttribute("data-theme");
  if (dt && /dark/i.test(dt)) return true;
  if (document.body) {
    const bg = getComputedStyle(document.body).backgroundColor;
    const m = bg && bg.match(/\d+/g);
    if (m && m.length >= 3) {
      const [r, g, b] = m.map(Number);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
    }
  }
  return false;
}

function applyClasses() {
  const el = document.documentElement;
  el.classList.toggle("lfb-feed", blocking());
  el.classList.toggle("lfb-home", isHomeFeed());
  el.classList.toggle("lfb-dark", isDarkTheme());
}

// The center column only — anchored on the stable mainFeed test id.
function getCenterColumn() {
  const explicit = document.querySelector(".scaffold-layout__main");
  if (explicit) return explicit;
  const feed =
    document.querySelector('[data-testid="mainFeed"]') ||
    document.querySelector(".scaffold-finite-scroll__content") ||
    document.querySelector(".scaffold-finite-scroll");
  return feed ? feed.parentElement : null;
}

function pickQuote() {
  const list =
    typeof LFB_QUOTES !== "undefined" && LFB_QUOTES.length
      ? LFB_QUOTES
      : ["You came here to do something specific. Go do it."];
  return list[Math.floor(Math.random() * list.length)];
}

// Must match reclaimedParts() in popup.js so the card and popup always agree.
function formatSaved(minutes) {
  if (minutes >= 60) {
    const hrs = minutes / 60;
    return (hrs >= 10 ? Math.round(hrs) : hrs.toFixed(1)) + " hrs";
  }
  return Math.round(minutes) + " min";
}

function recordDodge() {
  if (!statsReady) return;
  stats.minutesSaved = (stats.minutesSaved || 0) + MINUTES_PER_DODGE;
  chrome.storage.local.set({ lfbStats: stats });
}

function makeFocusCard() {
  const card = document.createElement("div");
  card.className = "lfb-focus-card";

  const emoji = document.createElement("div");
  emoji.className = "lfb-focus-card__emoji";
  emoji.textContent = "\u{1F9D8}";

  const quote = document.createElement("p");
  quote.className = "lfb-focus-card__quote";
  quote.textContent = "\u201C" + pickQuote() + "\u201D";

  const label = document.createElement("p");
  label.className = "lfb-focus-card__label";
  label.textContent = "Feed hidden \u2014 stay focused";

  const stat = document.createElement("p");
  stat.className = "lfb-focus-card__stat";
  stat.textContent =
    (stats.minutesSaved || 0) > 0
      ? "\u2248 " + formatSaved(stats.minutesSaved) + " reclaimed so far"
      : "Your focus time starts now.";

  const snooze = document.createElement("button");
  snooze.className = "lfb-focus-card__snooze";
  snooze.type = "button";
  snooze.textContent = "Peek at the feed for " + SNOOZE_MINUTES + " min";
  snooze.addEventListener("click", () => setSnooze(SNOOZE_MINUTES));

  card.append(emoji, quote, label, stat, snooze);
  return card;
}

// Hide every child of the center column except our card. Reversible.
function hideFeed() {
  const column = getCenterColumn();
  if (!column) return;

  let card = column.querySelector(":scope > .lfb-focus-card");

  if (!blocking() || !isHomeFeed()) {
    if (card) card.remove();
    return;
  }

  if (!card) {
    recordDodge();
    card = makeFocusCard();
    column.prepend(card);
  }

  for (const child of column.children) {
    if (child !== card) hide(child);
  }
}

function refresh() {
  applyClasses();
  restoreAll();
  hideFeed();
}

// LinkedIn is a single-page app that lazy-renders content, so re-run on DOM
// mutations (debounced via rAF) to catch navigations and late-loaded modules.
let scheduled = false;
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    applyClasses();
    if (!blocking() || !isHomeFeed()) restoreAll();
    hideFeed();
  });
}

function startObserver() {
  const target = document.body || document.documentElement;
  new MutationObserver(schedule).observe(target, {
    childList: true,
    subtree: true,
  });
}

function init() {
  refresh();
  startObserver();
}

chrome.storage.sync.get(DEFAULTS, (stored) => {
  settings = { ...DEFAULTS, ...stored };
  chrome.storage.local.get({ lfbStats: {}, lfbSnoozeUntil: 0 }, (r) => {
    const s = r.lfbStats || {};
    stats = {
      minutesSaved:
        s.minutesSaved != null
          ? s.minutesSaved
          : (s.feedsAvoided || 0) * MINUTES_PER_DODGE,
    };
    snoozeUntil = r.lfbSnoozeUntil || 0;
    statsReady = true;
    scheduleSnoozeTimer();
    applyClasses();
    if (document.body) {
      init();
    } else {
      document.addEventListener("DOMContentLoaded", init);
    }
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync") {
    for (const [key, { newValue }] of Object.entries(changes)) {
      settings[key] = newValue;
    }
    refresh();
  } else if (area === "local" && changes.lfbSnoozeUntil) {
    const wasSnoozed = isSnoozed();
    snoozeUntil = changes.lfbSnoozeUntil.newValue || 0;
    scheduleSnoozeTimer();
    if (isSnoozed() && !wasSnoozed && isHomeFeed()) {
      location.reload();
    } else {
      refresh();
    }
  }
});
