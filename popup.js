const DEFAULTS = { enabled: true };
const MINUTES_PER_DODGE = 6; // for migrating older "feeds avoided" data
const SNOOZE_MINUTES = 5;

const enabledEl = document.getElementById("enabled");
const statusEl = document.getElementById("status");
const amountEl = document.getElementById("amount");
const unitEl = document.getElementById("unit");
const snoozeLabelEl = document.getElementById("snoozeLabel");
const snoozeBtnEl = document.getElementById("snoozeBtn");

let snoozeUntil = 0;
let countdownTimer = null;

function minutesFrom(s) {
  s = s || {};
  return s.minutesSaved != null
    ? s.minutesSaved
    : (s.feedsAvoided || 0) * MINUTES_PER_DODGE;
}

// Must match formatSaved() in content.js so the card and popup always agree.
function reclaimedParts(minutes) {
  if (minutes >= 60) {
    const hrs = minutes / 60;
    return {
      num: hrs >= 10 ? String(Math.round(hrs)) : hrs.toFixed(1),
      unit: "hrs reclaimed",
    };
  }
  return { num: String(Math.round(minutes)), unit: "min reclaimed" };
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

function renderStats(minutes) {
  const p = reclaimedParts(minutes);
  amountEl.textContent = p.num;
  unitEl.textContent = p.unit;
}

chrome.storage.sync.get(DEFAULTS, (s) => render(s.enabled !== false));
chrome.storage.local.get({ lfbStats: {}, lfbSnoozeUntil: 0 }, (r) => {
  snoozeUntil = r.lfbSnoozeUntil || 0;
  renderStats(minutesFrom(r.lfbStats));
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
      renderStats(minutesFrom(changes.lfbStats.newValue));
    }
    if (changes.lfbSnoozeUntil) {
      snoozeUntil = changes.lfbSnoozeUntil.newValue || 0;
      render(enabledEl.checked);
    }
  }
});
