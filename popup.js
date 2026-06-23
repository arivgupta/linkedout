const DEFAULTS = { enabled: true };
const MINUTES_PER_DODGE = 6; // only for migrating older "minutes saved" data
const SNOOZE_MINUTES = 5;

const enabledEl = document.getElementById("enabled");
const statusEl = document.getElementById("status");
const amountEl = document.getElementById("amount");
const unitEl = document.getElementById("unit");
const snoozeLabelEl = document.getElementById("snoozeLabel");
const snoozeBtnEl = document.getElementById("snoozeBtn");

let snoozeUntil = 0;
let countdownTimer = null;

function feedsAvoidedFrom(s) {
  s = s || {};
  return s.feedsAvoided != null
    ? s.feedsAvoided
    : Math.round((s.minutesSaved || 0) / MINUTES_PER_DODGE);
}

function isSnoozed() {
  return snoozeUntil && Date.now() < snoozeUntil;
}

function render(enabled) {
  enabledEl.checked = enabled;
  statusEl.textContent = enabled
    ? isSnoozed()
      ? "Snoozed"
      : "Blocking your feed"
    : "Feed blocker is off";
  document.body.classList.toggle("off", !enabled);
  renderSnooze();
}

function renderSnooze() {
  if (isSnoozed()) {
    const left = Math.max(0, snoozeUntil - Date.now());
    const m = Math.floor(left / 60000);
    const s = Math.floor((left % 60000) / 1000);
    snoozeLabelEl.textContent =
      "Feed visible \u00B7 " + m + ":" + String(s).padStart(2, "0") + " left";
    snoozeBtnEl.textContent = "Resume blocking";
    ensureCountdown();
  } else {
    snoozeLabelEl.textContent = "Need a quick peek?";
    snoozeBtnEl.textContent = "Snooze " + SNOOZE_MINUTES + " min";
    stopCountdown();
  }
}

function ensureCountdown() {
  if (countdownTimer) return;
  countdownTimer = setInterval(() => {
    if (!isSnoozed()) {
      stopCountdown();
      render(enabledEl.checked);
      return;
    }
    renderSnooze();
  }, 1000);
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function renderStats(count) {
  amountEl.textContent = String(count);
  unitEl.textContent = count === 1 ? "feed avoided" : "feeds avoided";
}

chrome.storage.sync.get(DEFAULTS, (s) => render(s.enabled !== false));
chrome.storage.local.get({ lfbStats: {}, lfbSnoozeUntil: 0 }, (r) => {
  snoozeUntil = r.lfbSnoozeUntil || 0;
  renderStats(feedsAvoidedFrom(r.lfbStats));
  render(enabledEl.checked);
});

enabledEl.addEventListener("change", () => {
  const enabled = enabledEl.checked;
  render(enabled);
  chrome.storage.sync.set({ enabled });
});

snoozeBtnEl.addEventListener("click", () => {
  snoozeUntil = isSnoozed() ? 0 : Date.now() + SNOOZE_MINUTES * 60000;
  chrome.storage.local.set({ lfbSnoozeUntil: snoozeUntil });
  render(enabledEl.checked);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") {
    if (changes.lfbStats) {
      renderStats(feedsAvoidedFrom(changes.lfbStats.newValue));
    }
    if (changes.lfbSnoozeUntil) {
      snoozeUntil = changes.lfbSnoozeUntil.newValue || 0;
      render(enabledEl.checked);
    }
  }
});
