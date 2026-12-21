import { useEffect } from 'react';

let sharedPrayerCoordinates = null; // In-memory only; carries GPS across SPA routes.

export function useMuslimDailyFeatures(pathname) {
  useEffect(() => initializeMuslimDailyFeatures(), [pathname]);
}

function initializeMuslimDailyFeatures() {
  "use strict";

  // Roohi Hub — selected Islamic features only.
  // Prayer/Qibla/Hijri-date/Asma data: AlAdhan API.
  // Quran text/translations/audio: AlQuran Cloud / Islamic Network CDN.
  // Personal bookmarks, tasbeeh progress and azkar checks remain in this browser.

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];
  const isHomePage = Boolean($("#home"));
  const hasPrayerAlarmsPage = Boolean($("#prayerAlarms"));
  const hasPrayerPage = Boolean($("#prayer")) && !hasPrayerAlarmsPage;
  const hasPrayerSchedule = hasPrayerPage || hasPrayerAlarmsPage;
  const hasQuranPage = Boolean($("#quran"));
  const hasNamesPage = Boolean($("#names"));
  const hasAzkarPage = Boolean($("#azkar"));
  const hasTasbeehPage = Boolean($("#tasbeeh"));
  const hasSavedPage = Boolean($("#bookmarksList"));

  const STORAGE_KEY = "muslimDaily.selected.v1";
  const ALADHAN = "https://api.aladhan.com/v1";
  const QURAN = "https://api.alquran.cloud/v1";
  const QURAN_AUDIO = "https://cdn.islamic.network/quran/audio/128/ar.alafasy";
  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const BUILTIN_PRAYER_SOUNDS = [
    { id: "audio-soft-adhan", label: "Soft Adhan", source: "/audio/soft-adhan.mp3" },
    { id: "audio-full-adhan", label: "Full Adhan", source: "/audio/full-adhan.mp3" },
    { id: "audio-islamic-chimes", label: "Islamic Chimes", source: "/audio/islamic-chimes.mp3" },
    { id: "audio-nature", label: "Nature Sounds", source: "/audio/nature-sounds.mp3" },
    { id: "audio-water", label: "Water Sounds", source: "/audio/water-sounds.mp3" },
  ];
  const PRAYER_SOUND_KEYS = BUILTIN_PRAYER_SOUNDS.map(({ id }) => id);
  const isPrayerSoundKey = (sound) =>
    PRAYER_SOUND_KEYS.includes(sound) ||
    (typeof sound === "string" && /^adhan-[\w-]+$/.test(sound));
  const pad = (value) => String(value).padStart(2, "0");
  const localDateKey = (date = new Date()) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const apiDate = (date = new Date()) =>
    `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;

  const defaults = {
    theme: "dark",
    favorites: [],
    azkarChecks: {},
    tasbeeh: { count: 0, target: 33, selected: "SubhanAllah", customZikrs: [] },
  };

  function readStorage() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved && typeof saved === "object" ? saved : {};
    } catch (error) {
      console.warn("Saved app data could not be read:", error);
      return {};
    }
  }

  const state = { ...defaults, ...readStorage() };
  // Drop data from the removed Ramadan tracker.
  delete state.fastingDays;
  if (!Array.isArray(state.favorites)) state.favorites = [];
  const savedPrayerPreferences =
    state.prayerPreferences && typeof state.prayerPreferences === "object"
      ? state.prayerPreferences
      : {};
  state.prayerPreferences = {
    city:
      typeof savedPrayerPreferences.city === "string" &&
      savedPrayerPreferences.city.trim()
        ? savedPrayerPreferences.city.trim()
        : "Karachi",
    country:
      typeof savedPrayerPreferences.country === "string" &&
      savedPrayerPreferences.country.trim()
        ? savedPrayerPreferences.country.trim()
        : "Pakistan",
    method: ["1", "2", "3", "4", "5", "13"].includes(
      String(savedPrayerPreferences.method),
    )
      ? String(savedPrayerPreferences.method)
      : "1",
    school: ["0", "1"].includes(String(savedPrayerPreferences.school))
      ? String(savedPrayerPreferences.school)
      : "1",
  };
  if (!state.azkarChecks || typeof state.azkarChecks !== "object")
    state.azkarChecks = {};
  if (!state.tasbeeh || typeof state.tasbeeh !== "object")
    state.tasbeeh = {
      count: 0,
      target: 33,
      selected: "SubhanAllah",
      customZikrs: [],
    };
  state.tasbeeh.count = Math.max(0, Number(state.tasbeeh.count) || 0);
  state.tasbeeh.target = Math.min(
    99999,
    Math.max(1, Number(state.tasbeeh.target) || 33),
  );
  if (!Array.isArray(state.tasbeeh.customZikrs)) state.tasbeeh.customZikrs = [];
  if (!state.prayerAlerts || typeof state.prayerAlerts !== "object")
    state.prayerAlerts = {};
  state.prayerAlerts.soundEnabled =
    typeof state.prayerAlerts.soundEnabled === "boolean"
      ? state.prayerAlerts.soundEnabled
      : true;
  const legacyPrayerSound = PRAYER_SOUND_KEYS.includes(state.prayerAlerts.prayerSound)
    ? state.prayerAlerts.prayerSound
    : "audio-soft-adhan";
  const savedPrayerSettings =
    state.prayerAlerts.prayers && typeof state.prayerAlerts.prayers === "object"
      ? state.prayerAlerts.prayers
      : {};
  const normalizeAlarmSettings = (settings = {}, fallbackSound = legacyPrayerSound) => {
    const savedVolume = Number(settings.volume);
    return {
      enabled: settings.enabled !== false,
      sound: isPrayerSoundKey(settings.sound) ? settings.sound : fallbackSound,
      volume: Number.isFinite(savedVolume)
        ? Math.max(0, Math.min(100, savedVolume))
        : 70,
      repeatEverySeconds: [0, 5, 10].includes(Number(settings.repeatEverySeconds))
        ? Number(settings.repeatEverySeconds)
        : 10,
      durationSeconds: [10, 30, 60, 120].includes(Number(settings.durationSeconds))
        ? Number(settings.durationSeconds)
        : 30,
      repeatUntilDismissed: settings.repeatUntilDismissed === true,
    };
  };
  state.prayerAlerts.prayers = Object.fromEntries(
    PRAYERS.map((prayer) => [
      prayer,
      normalizeAlarmSettings(savedPrayerSettings[prayer]),
    ]),
  );
  state.prayerAlerts.snoozeMinutes = [5, 10, 15].includes(
    Number(state.prayerAlerts.snoozeMinutes),
  )
    ? Number(state.prayerAlerts.snoozeMinutes)
    : 5;
  state.prayerAlerts.alarms = Array.isArray(state.prayerAlerts.alarms)
    ? state.prayerAlerts.alarms
        .filter(
          (alarm) =>
            alarm &&
            PRAYERS.includes(alarm.prayer) &&
            /^([01]\d|2[0-3]):[0-5]\d$/.test(alarm.time),
        )
        .map((alarm, index) => ({
          id:
            typeof alarm.id === "string" && alarm.id
              ? alarm.id
              : `custom-${alarm.prayer}-${index}`,
          prayer: alarm.prayer,
          time: alarm.time,
          ...normalizeAlarmSettings(alarm, legacyPrayerSound),
        }))
    : [];
  state.prayerAlerts.alarms = state.prayerAlerts.alarms.filter(
    (alarm, index, alarms) =>
      alarms.findIndex((entry) => entry.prayer === alarm.prayer) === index,
  );

  let toastTimer = null;
  let isActive = true;
  let prayerData = null;
  let locationData = sharedPrayerCoordinates;
  let nextPrayerTarget = null;
  let countdownTimer = null;
  let prayerRequestId = 0;
  let loadedPrayerDateKey = null;
  let lastPrayerTickAt = null;
  let lastDateRefreshAttemptAt = 0;
  const announcedPrayerTimes = new Set();
  const announcedCustomAlarms = new Set();
  let alarmAudioContext = null;
  const adhanSounds = new Map();
  let prayerAlarmDatabase = null;
  let activeAlarm = null;
  let pendingAlarms = [];
  let alarmRepeatTimer = null;
  let alarmDurationTimer = null;
  let alarmSnoozeTimer = null;
  let previewAlarmTimer = null;
  let activePreviewSound = null;
  let activeAlarmAudio = null;
  let activeAlarmObjectUrl = null;
  let activeAlarmMediaSource = null;
  let activeAlarmMediaGain = null;
  const activeAlarmOscillators = new Set();
  let allNames = [];
  let activeAzkarTab = "morning";
  let currentSurah = null;
  let surahRequestId = 0;
  let qiblaCleanup = null;
  let visibilityHandler = null;

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Could not save Roohi Hub data:", error);
      toast("Browser storage is full or unavailable.");
    }
  }

  function toast(message) {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("show"), 2600);
  }

  function textNode(tag, text, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text == null ? "" : String(text);
    return element;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  async function api(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const result = await response.json();
      if (result.code && Number(result.code) >= 400) {
        throw new Error(result.status || "The data service returned an error.");
      }
      return result;
    } finally {
      clearTimeout(timeout);
    }
  }

  // ------------------------------
  // Theme, navigation and dates
  // ------------------------------
  function applyTheme() {
    document.body.classList.toggle("light", state.theme === "light");
    const themeToggle = $("#themeToggle");
    if (themeToggle) {
      themeToggle.setAttribute(
        "aria-label",
        state.theme === "light"
          ? "Switch to dark theme"
          : "Switch to light theme",
      );
    }
  }

  const themeToggle = $("#themeToggle");
  if (themeToggle) themeToggle.onclick = () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    applyTheme();
    save();
  };
  applyTheme();

  function updateGregorianDate() {
    const gregorianDate = $("#gregorianDate, #prayerGregorianDate");
    if (gregorianDate) {
      gregorianDate.textContent = new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(new Date());
    }
    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();
  }
  updateGregorianDate();

  // ------------------------------
  // Location helpers
  // ------------------------------
  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Location access is not supported by this browser."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        (error) => {
          const messages = {
            1: "Location permission was denied. You can enter a city instead.",
            2: "Your device could not determine its location.",
            3: "The location request timed out. Please try again.",
          };
          reject(new Error(messages[error.code] || "Location is unavailable."));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 },
      );
    });
  }

  function cleanTime(value) {
    return String(value || "")
      .split(" ")[0]
      .slice(0, 5);
  }

  function dateKeyAtZone(timeZone, offsetDays = 0) {
    if (!timeZone)
      return localDateKey(new Date(Date.now() + offsetDays * 86400000));
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const values = Object.fromEntries(
        parts.map((part) => [part.type, part.value]),
      );
      const zoned = new Date(
        Number(values.year),
        Number(values.month) - 1,
        Number(values.day) + offsetDays,
      );
      return localDateKey(zoned);
    } catch {
      return localDateKey(new Date(Date.now() + offsetDays * 86400000));
    }
  }

  function zonedTimeToDate(dateKey, time, timeZone) {
    const match = /^([0-2]\d):([0-5]\d)/.exec(time || "");
    if (!match) return null;
    const [year, month, day] = dateKey.split("-").map(Number);
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
    if (!timeZone) return new Date(year, month - 1, day, hour, minute);

    let guess = desiredUtc;
    try {
      for (let i = 0; i < 3; i += 1) {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone,
          hourCycle: "h23",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).formatToParts(new Date(guess));
        const values = Object.fromEntries(
          parts.map((part) => [part.type, part.value]),
        );
        const representedUtc = Date.UTC(
          Number(values.year),
          Number(values.month) - 1,
          Number(values.day),
          Number(values.hour),
          Number(values.minute),
          Number(values.second),
        );
        guess += desiredUtc - representedUtc;
      }
      return new Date(guess);
    } catch {
      return new Date(year, month - 1, day, hour, minute);
    }
  }

  // ------------------------------
  // Live prayer times
  // ------------------------------
  function buildPrayerUrl(dateKey = dateKeyAtZone(prayerData?.meta?.timezone)) {
    const { method, school, city, country } = state.prayerPreferences;
    const params = new URLSearchParams({ method, school });
    const date = dateKey.split("-").reverse().join("-");

    if (locationData) {
      params.set("latitude", locationData.latitude);
      params.set("longitude", locationData.longitude);
      return `${ALADHAN}/timings/${date}?${params.toString()}`;
    }

    if (!city || !country) {
      throw new Error(
        "Enter both a city and country, or use your device location.",
      );
    }
    params.set("city", city);
    params.set("country", country);
    return `${ALADHAN}/timingsByCity/${date}?${params.toString()}`;
  }

  function findNextPrayer(timings, timeZone) {
    const today = dateKeyAtZone(timeZone);
    const now = Date.now();

    for (const name of PRAYERS) {
      const target = zonedTimeToDate(today, cleanTime(timings[name]), timeZone);
      if (target && target.getTime() > now)
        return { name, target, tomorrow: false };
    }

    const tomorrow = dateKeyAtZone(timeZone, 1);
    const fajr = zonedTimeToDate(tomorrow, cleanTime(timings.Fajr), timeZone);
    return fajr ? { name: "Fajr", target: fajr, tomorrow: true } : null;
  }

  function renderPrayerClock(timeZone) {
    const clock = $("#livePrayerClock");
    const zoneLabel = $("#livePrayerClockZone");
    if (!clock || !zoneLabel) return;

    const now = new Date();
    try {
      clock.textContent = new Intl.DateTimeFormat(undefined, {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(now);
      zoneLabel.textContent = timeZone || "Device local time";
    } catch (error) {
      console.warn("Prayer clock timezone could not be formatted:", error);
      clock.textContent = new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(now);
      zoneLabel.textContent = "Device local time";
    }
  }

  function updateNextPrayer(timings, timeZone) {
    nextPrayerTarget = findNextPrayer(timings, timeZone);
    if (!nextPrayerTarget) {
      const label = $("#nextPrayerLabel");
      const countdown = $("#nextPrayerCountdown");
      if (label) label.textContent = "Next prayer: unavailable";
      if (countdown) countdown.textContent = "--:--:--";
      return;
    }

    const label = $("#nextPrayerLabel");
    const countdown = $("#nextPrayerCountdown");
    if (label) {
      label.textContent =
        `Next prayer: ${nextPrayerTarget.name}${nextPrayerTarget.tomorrow ? " (tomorrow)" : ""}`;
    }
    $$(".time-item").forEach((item) => {
      item.classList.toggle(
        "active",
        !nextPrayerTarget.tomorrow &&
          item.dataset.prayerTime === nextPrayerTarget.name,
      );
    });

    const difference = Math.max(0, nextPrayerTarget.target.getTime() - Date.now());
    const hours = Math.floor(difference / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const seconds = Math.floor((difference % 60000) / 1000);
    if (countdown) {
      countdown.textContent =
        `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
  }

  function getAlarmAudioContext() {
    const AudioContextConstructor =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor)
      throw new Error("Audio playback is not supported by this browser.");
    if (!alarmAudioContext) alarmAudioContext = new AudioContextConstructor();
    return alarmAudioContext;
  }

  async function prepareAlarmAudio() {
    const audioContext = getAlarmAudioContext();
    if (audioContext.state === "suspended") await audioContext.resume();
  }

  function openPrayerAlarmDatabase() {
    if (prayerAlarmDatabase) return Promise.resolve(prayerAlarmDatabase);
    if (!window.indexedDB)
      return Promise.reject(new Error("Local audio storage is not supported."));

    return new Promise((resolve, reject) => {
      const request = window.indexedDB.open("roohi-hub-prayer-audio", 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("adhan-recordings"))
          database.createObjectStore("adhan-recordings", { keyPath: "id" });
      };
      request.onsuccess = () => {
        prayerAlarmDatabase = request.result;
        resolve(prayerAlarmDatabase);
      };
      request.onerror = () =>
        reject(request.error || new Error("Could not open local audio storage."));
      request.onblocked = () =>
        reject(new Error("Local audio storage is blocked by another tab."));
    });
  }

  async function runAdhanStore(mode, action) {
    const database = await openPrayerAlarmDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("adhan-recordings", mode);
      let request;
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () =>
        reject(
          transaction.error ||
            request?.error ||
            new Error("Local audio storage failed."),
        );
      transaction.onabort = () =>
        reject(
          transaction.error ||
            request?.error ||
            new Error("Local audio storage was interrupted."),
        );
      try {
        request = action(transaction.objectStore("adhan-recordings"));
      } catch (error) {
        reject(error);
      }
    });
  }

  function getSoundLabel(sound) {
    const builtin = BUILTIN_PRAYER_SOUNDS.find((entry) => entry.id === sound);
    if (builtin) return builtin.label;
    return adhanSounds.get(sound)?.name || "Unavailable Adhan recording";
  }

  function createSoundSelect(value, className = "") {
    const select = document.createElement("select");
    if (className) select.className = className;
    select.dataset.soundSelect = "";
    const builtins = document.createElement("optgroup");
    builtins.label = "Built-in sounds";
    BUILTIN_PRAYER_SOUNDS.forEach(({ id, label }) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = label;
      builtins.appendChild(option);
    });
    select.appendChild(builtins);
    if (adhanSounds.size) {
      const recordings = document.createElement("optgroup");
      recordings.label = "Adhan recordings on this device";
      adhanSounds.forEach(({ id, name }) => {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = name;
        recordings.appendChild(option);
      });
      select.appendChild(recordings);
    }
    select.value = value;
    if (select.value !== value) select.value = "audio-soft-adhan";
    return select;
  }

  function refreshSoundSelects() {
    $$("[data-sound-select]").forEach((select) => {
      const value = select.value || select.dataset.savedSound || "audio-soft-adhan";
      const updated = createSoundSelect(value, select.className);
      updated.id = select.id;
      Object.entries(select.dataset).forEach(([key, dataValue]) => {
        updated.dataset[key] = dataValue;
      });
      if (select.hasAttribute("aria-label"))
        updated.setAttribute("aria-label", select.getAttribute("aria-label"));
      updated.dataset.savedSound = updated.value;
      select.replaceWith(updated);
      const preview = updated.closest("label")?.querySelector("[data-preview-sound]");
      if (preview) {
        preview.dataset.sound = updated.value;
        updated.addEventListener("change", () => {
          preview.dataset.sound = updated.value;
        });
      }
    });
  }

  function addSelectField(parent, title, value, options, dataset, className = "") {
    const label = document.createElement("label");
    if (className) label.className = className;
    label.appendChild(textNode("span", title));
    const select = document.createElement("select");
    Object.entries(dataset).forEach(([key, dataValue]) => {
      select.dataset[key] = dataValue;
    });
    options.forEach(([optionValue, optionLabel]) => {
      const option = document.createElement("option");
      option.value = optionValue;
      option.textContent = optionLabel;
      select.appendChild(option);
    });
    select.value = String(value);
    label.appendChild(select);
    parent.appendChild(label);
    return select;
  }

  function addSoundField(parent, value, dataset) {
    const label = document.createElement("label");
    label.className = "prayer-alarm-control prayer-alarm-sound-control";
    label.appendChild(textNode("span", "Sound"));
    const select = createSoundSelect(value);
    select.setAttribute(
      "aria-label",
      dataset.prayer
        ? `${dataset.prayer} prayer alarm sound`
        : "Custom prayer alarm sound",
    );
    Object.entries(dataset).forEach(([key, dataValue]) => {
      select.dataset[key] = dataValue;
    });
    label.appendChild(select);
    const preview = textNode("button", "Preview", "outline-button prayer-alarm-preview");
    preview.type = "button";
    preview.dataset.previewSound = "";
    preview.dataset.sound = value;
    if (dataset.prayer) preview.dataset.prayer = dataset.prayer;
    if (dataset.alarmId) preview.dataset.alarmId = dataset.alarmId;
    label.appendChild(preview);
    select.addEventListener("change", () => {
      preview.dataset.sound = select.value;
    });
    parent.appendChild(label);
    return select;
  }

  function addVolumeField(parent, volume, dataset, outputId = "") {
    const label = document.createElement("label");
    label.className = "prayer-alarm-control prayer-alarm-volume-control";
    const title = document.createElement("span");
    title.textContent = "Volume ";
    const output = document.createElement("output");
    output.textContent = `${volume}%`;
    if (outputId) output.id = outputId;
    title.appendChild(output);
    const input = document.createElement("input");
    input.type = "range";
    input.min = "0";
    input.max = "100";
    input.step = "5";
    input.value = String(volume);
    Object.entries(dataset).forEach(([key, dataValue]) => {
      input.dataset[key] = dataValue;
    });
    input.addEventListener("input", () => {
      output.textContent = `${input.value}%`;
    });
    label.append(title, input);
    parent.appendChild(label);
  }

  function addAlarmRepeatSettings(parent, settings, dataset) {
    const fieldData = (field) =>
      dataset.prayer
        ? { ...dataset, prayerField: field }
        : { ...dataset, alarmField: field };
    addSelectField(
      parent,
      "Repeat",
      settings.repeatEverySeconds,
      [["0", "Once"], ["5", "Every 5 sec"], ["10", "Every 10 sec"]],
      fieldData("repeatEverySeconds"),
    );
    addSelectField(
      parent,
      "Play for",
      settings.durationSeconds,
      [["10", "10 sec"], ["30", "30 sec"], ["60", "1 min"], ["120", "2 min"]],
      fieldData("durationSeconds"),
    );
    const repeatLabel = document.createElement("label");
    repeatLabel.className = "prayer-repeat-until-dismissed";
    const repeatInput = document.createElement("input");
    repeatInput.type = "checkbox";
    repeatInput.checked = settings.repeatUntilDismissed;
    if (dataset.prayer) repeatInput.dataset.prayerField = "repeatUntilDismissed";
    else repeatInput.dataset.alarmField = "repeatUntilDismissed";
    Object.entries(dataset).forEach(([key, dataValue]) => {
      repeatInput.dataset[key] = dataValue;
    });
    repeatLabel.append(repeatInput, textNode("span", "Repeat until dismissed"));
    parent.appendChild(repeatLabel);
  }

  function addAlarmToggle(parent, enabled, title, dataset) {
    const label = document.createElement("label");
    label.className = "prayer-alarm-enabled";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = enabled;
    input.setAttribute("aria-label", title);
    Object.entries(dataset).forEach(([key, dataValue]) => {
      input.dataset[key] = dataValue;
    });
    label.append(input, textNode("span", enabled ? "On" : "Off"));
    parent.appendChild(label);
  }

  function renderPrayerAlarmSettings() {
    const host = $("#prayerIndividualSettings");
    if (!host) return;
    host.replaceChildren();
    PRAYERS.forEach((prayer) => {
      const settings = state.prayerAlerts.prayers[prayer];
      const card = document.createElement("article");
      card.className = "prayer-individual-card";
      const heading = document.createElement("div");
      heading.className = "prayer-individual-heading";
      heading.appendChild(textNode("strong", prayer));
      addAlarmToggle(heading, settings.enabled, `Enable ${prayer} prayer alarm`, {
        prayer,
        prayerField: "enabled",
      });
      card.appendChild(heading);
      const controls = document.createElement("div");
      controls.className = "prayer-individual-controls";
      addSoundField(controls, settings.sound, { prayer, prayerField: "sound" });
      addVolumeField(controls, settings.volume, { prayer, prayerField: "volume" });
      addAlarmRepeatSettings(controls, settings, { prayer });
      card.appendChild(controls);
      host.appendChild(card);
    });
  }

  function renderAdhanLibrary() {
    const host = $("#prayerAdhanLibrary");
    if (!host) return;
    host.replaceChildren();
    adhanSounds.forEach(({ id, name }) => {
      const item = document.createElement("div");
      item.className = "prayer-audio-library-item";
      item.appendChild(textNode("span", name));
      const remove = textNode("button", "Remove", "outline-button");
      remove.type = "button";
      remove.dataset.removeAdhan = id;
      remove.setAttribute("aria-label", `Remove ${name} recording`);
      item.appendChild(remove);
      host.appendChild(item);
    });
    refreshSoundSelects();
  }

  async function loadAdhanLibrary() {
    if (!window.indexedDB) {
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Your browser does not support local Adhan audio storage.";
      return;
    }
    try {
      const recordings = await runAdhanStore(
        "readonly",
        (store) => store.getAll(),
      );
      if (!isActive || !hasPrayerAlarmsPage) return;
      adhanSounds.clear();
      recordings.forEach((recording) => adhanSounds.set(recording.id, recording));
      renderAdhanLibrary();
      renderPrayerAlarmSettings();
      focusLinkedPrayerSetting();
      renderCustomPrayerAlarms();
      fillCustomAlarmForm();
    } catch (error) {
      console.error("Could not load local Adhan recordings:", error);
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Saved Adhan recordings could not be loaded from this device.";
    }
  }

  async function importAdhanRecording(file) {
    if (!file) return;
    const isAudioFile =
      file.type.startsWith("audio/") ||
      /\.(mp3|m4a|aac|wav|ogg|opus|webm)$/i.test(file.name);
    if (!isAudioFile || file.size > 25 * 1024 * 1024) {
      toast("Choose an audio file smaller than 25 MB.");
      return;
    }
    try {
      const id = `adhan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const recording = {
        id,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Adhan recording",
        blob: file,
      };
      await runAdhanStore("readwrite", (store) => store.put(recording));
      if (!isActive || !hasPrayerAlarmsPage) return;
      adhanSounds.set(id, recording);
      renderAdhanLibrary();
      renderPrayerAlarmSettings();
      renderCustomPrayerAlarms();
      $("#prayerAlarmSound").value = id;
      toast("Adhan audio imported on this device.");
    } catch (error) {
      console.error("Could not import Adhan audio:", error);
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Adhan audio could not be saved. Check device storage and try again.";
    }
  }

  async function removeAdhanRecording(id) {
    try {
      await runAdhanStore("readwrite", (store) => store.delete(id));
      if (!isActive || !hasPrayerAlarmsPage) return;
      if (activeAlarm?.sound === id) stopAlarmPlayback();
      adhanSounds.delete(id);
      Object.values(state.prayerAlerts.prayers).forEach((settings) => {
        if (settings.sound === id) settings.sound = "audio-soft-adhan";
      });
      state.prayerAlerts.alarms.forEach((alarm) => {
        if (alarm.sound === id) alarm.sound = "audio-soft-adhan";
      });
      save();
      renderAdhanLibrary();
      renderPrayerAlarmSettings();
      renderCustomPrayerAlarms();
      toast("Adhan recording removed from this device.");
    } catch (error) {
      console.error("Could not remove Adhan audio:", error);
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Adhan audio could not be removed from this device.";
    }
  }

  function renderCustomPrayerAlarms() {
    const host = $("#prayerAlarmList");
    if (!host) return;
    host.replaceChildren();
    if (!state.prayerAlerts.alarms.length) {
      host.append(
        textNode("p", "No custom alarms yet. Add one for any prayer.", "prayer-alarm-empty"),
      );
      return;
    }

    state.prayerAlerts.alarms.forEach((alarm) => {
      const row = document.createElement("article");
      row.className = "prayer-alarm-row";
      row.dataset.alarmId = alarm.id;
      const heading = document.createElement("div");
      heading.className = "prayer-alarm-details";
      heading.append(
        textNode("strong", alarm.prayer),
        textNode("span", `${alarm.time} · ${getSoundLabel(alarm.sound)}`),
      );
      addAlarmToggle(heading, alarm.enabled, `Enable ${alarm.prayer} custom alarm`, {
        alarmId: alarm.id,
        alarmField: "enabled",
      });
      const remove = textNode("button", "Remove", "outline-button prayer-alarm-remove");
      remove.type = "button";
      remove.dataset.removeAlarm = alarm.id;
      remove.setAttribute("aria-label", `Remove ${alarm.prayer} custom alarm`);
      const details = document.createElement("details");
      details.className = "prayer-custom-alarm-settings";
      details.appendChild(textNode("summary", "Alarm settings"));
      const form = document.createElement("div");
      form.className = "prayer-custom-alarm-controls";
      const timeLabel = document.createElement("label");
      timeLabel.className = "prayer-alarm-control";
      timeLabel.appendChild(textNode("span", "Alarm time"));
      const timeInput = document.createElement("input");
      timeInput.type = "time";
      timeInput.required = true;
      timeInput.value = alarm.time;
      timeInput.dataset.alarmId = alarm.id;
      timeInput.dataset.alarmField = "time";
      timeLabel.appendChild(timeInput);
      form.appendChild(timeLabel);
      addSoundField(form, alarm.sound, { alarmId: alarm.id, alarmField: "sound" });
      addVolumeField(form, alarm.volume, { alarmId: alarm.id, alarmField: "volume" });
      addAlarmRepeatSettings(form, alarm, { alarmId: alarm.id });
      details.appendChild(form);
      row.append(heading, remove, details);
      host.appendChild(row);
    });
    refreshSoundSelects();
  }

  function stopAlarmAudioSource(resetPreview = true) {
    if (activeAlarmAudio) {
      activeAlarmAudio.pause();
      activeAlarmAudio.currentTime = 0;
      activeAlarmAudio = null;
    }
    if (activeAlarmMediaSource) {
      activeAlarmMediaSource.disconnect();
      activeAlarmMediaSource = null;
    }
    if (activeAlarmMediaGain) {
      activeAlarmMediaGain.disconnect();
      activeAlarmMediaGain = null;
    }
    if (activeAlarmObjectUrl) {
      URL.revokeObjectURL(activeAlarmObjectUrl);
      activeAlarmObjectUrl = null;
    }
    activeAlarmOscillators.forEach((oscillator) => oscillator.stop());
    activeAlarmOscillators.clear();
    if (resetPreview) {
      activePreviewSound = null;
      resetPreviewControls();
    }
  }

  function resetPreviewControls() {
    $$("[data-preview-sound], #testPrayerAlarmSound").forEach((button) => {
      button.textContent = "Preview";
    });
  }

  async function playOneAlarmSound(sound, volume = 70, preservePreview = false) {
    if (volume <= 0) return;
    if (sound.startsWith("audio-")) {
      const builtin = BUILTIN_PRAYER_SOUNDS.find((entry) => entry.id === sound);
      if (!builtin?.source) throw new Error("This alarm audio is unavailable.");
      stopAlarmAudioSource(!preservePreview);
      const audio = new Audio(builtin.source);
      activeAlarmAudio = audio;
      try {
        const AudioContextConstructor =
          window.AudioContext || window.webkitAudioContext;
        if (AudioContextConstructor) {
          const audioContext = getAlarmAudioContext();
          if (audioContext.state === "suspended") await audioContext.resume();
          activeAlarmMediaSource = audioContext.createMediaElementSource(audio);
          activeAlarmMediaGain = audioContext.createGain();
          activeAlarmMediaGain.gain.setValueAtTime(
            Math.max(0, Math.min(1, volume / 100)),
            audioContext.currentTime,
          );
          activeAlarmMediaSource.connect(activeAlarmMediaGain);
          activeAlarmMediaGain.connect(audioContext.destination);
          audio.volume = 1;
        } else {
          audio.volume = Math.max(0, Math.min(1, volume / 100));
        }
        audio.onended = () => {
          if (activeAlarmAudio === audio) activeAlarmAudio = null;
          if (activeAlarmMediaSource) {
            activeAlarmMediaSource.disconnect();
            activeAlarmMediaSource = null;
          }
          if (activeAlarmMediaGain) {
            activeAlarmMediaGain.disconnect();
            activeAlarmMediaGain = null;
          }
          activePreviewSound = null;
          resetPreviewControls();
        };
        await audio.play();
      } catch (error) {
        stopAlarmAudioSource(!preservePreview);
        throw error;
      }
      return;
    }
    if (sound.startsWith("adhan-")) {
      const recording = adhanSounds.get(sound);
      if (!recording) throw new Error("This Adhan recording is not available.");
      stopAlarmAudioSource(!preservePreview);
      const source = URL.createObjectURL(recording.blob);
      const audio = new Audio(source);
      activeAlarmObjectUrl = source;
      activeAlarmAudio = audio;
      try {
        const AudioContextConstructor =
          window.AudioContext || window.webkitAudioContext;
        if (AudioContextConstructor) {
          const audioContext = getAlarmAudioContext();
          if (audioContext.state === "suspended") await audioContext.resume();
          activeAlarmMediaSource = audioContext.createMediaElementSource(audio);
          activeAlarmMediaGain = audioContext.createGain();
          activeAlarmMediaGain.gain.setValueAtTime(
            Math.max(0, Math.min(1, volume / 100)),
            audioContext.currentTime,
          );
          activeAlarmMediaSource.connect(activeAlarmMediaGain);
          activeAlarmMediaGain.connect(audioContext.destination);
          audio.volume = 1;
        } else {
          audio.volume = Math.max(0, Math.min(1, volume / 100));
        }
        audio.onended = () => {
          if (activeAlarmAudio === audio) activeAlarmAudio = null;
          if (activeAlarmObjectUrl === source) {
            activeAlarmObjectUrl = null;
            if (activeAlarmMediaSource) {
              activeAlarmMediaSource.disconnect();
              activeAlarmMediaSource = null;
            }
            if (activeAlarmMediaGain) {
              activeAlarmMediaGain.disconnect();
              activeAlarmMediaGain = null;
            }
          }
          URL.revokeObjectURL(source);
        };
        await audio.play();
      } catch (error) {
        stopAlarmAudioSource();
        throw error;
      }
      return;
    }

    throw new Error("This alarm sound is unavailable.");
  }

  async function previewAlarmSound(sound, volume, button = null) {
    clearTimeout(previewAlarmTimer);
    if (activePreviewSound === sound) {
      stopAlarmAudioSource();
      const status = $("#prayerSoundStatus");
      if (status) status.textContent = "Sound preview stopped.";
      if (button) button.textContent = "Preview";
      return;
    }
    stopAlarmAudioSource();
    activePreviewSound = sound;
    if (button) button.textContent = "Stop";
    try {
      await playOneAlarmSound(sound, volume, true);
      const status = $("#prayerSoundStatus");
      if (status) status.textContent = `Previewing ${getSoundLabel(sound)}.`;
      previewAlarmTimer = setTimeout(
        stopAlarmAudioSource,
        sound.startsWith("adhan-") || sound.startsWith("audio-") ? 15000 : 1500,
      );
    } catch (error) {
      console.error("Could not preview prayer alarm sound:", error);
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Sound preview could not play. Tap Preview again and check your device volume.";
      activePreviewSound = null;
      if (button) button.textContent = "Preview";
    }
  }

  function renderRingingAlarm() {
    const overlay = $("#prayerAlarmRinging");
    if (!overlay) return;
    overlay.hidden = !activeAlarm;
    if (!activeAlarm) return;
    $("#prayerAlarmRingingTitle").textContent = `${activeAlarm.title} alarm`;
    $("#prayerAlarmRingingStatus").textContent = activeAlarm.snoozed
      ? "Your snoozed alarm is ringing."
      : "Alarm is ringing. Keep this page open for playback.";
    $("#snoozePrayerAlarm").textContent =
      `Snooze ${state.prayerAlerts.snoozeMinutes} min`;
    $("#snoozePrayerAlarm").focus();
  }

  function stopAlarmPlayback() {
    clearInterval(alarmRepeatTimer);
    clearTimeout(alarmDurationTimer);
    clearTimeout(previewAlarmTimer);
    alarmRepeatTimer = null;
    alarmDurationTimer = null;
    stopAlarmAudioSource();
  }

  async function playActiveAlarmSound() {
    const ringingAlarm = activeAlarm;
    if (!ringingAlarm || !state.prayerAlerts.soundEnabled) return;
    try {
      await playOneAlarmSound(ringingAlarm.sound, ringingAlarm.volume);
      if (activeAlarm !== ringingAlarm) return;
      const status = $("#prayerSoundStatus");
      if (status) status.textContent = `Playing ${getSoundLabel(ringingAlarm.sound)}.`;
    } catch (error) {
      console.error("Could not play prayer alarm sound:", error);
      if (activeAlarm !== ringingAlarm) return;
      const status = $("#prayerSoundStatus");
      if (status)
        status.textContent =
          "Alarm audio could not play. Check browser sound permission and device volume.";
    }
  }

  function startAlarmRepeatTimer(alarm) {
    clearInterval(alarmRepeatTimer);
    alarmRepeatTimer = null;
    if (!state.prayerAlerts.soundEnabled) return;
    const intervalSeconds = alarm.repeatUntilDismissed
      ? alarm.repeatEverySeconds || 5
      : alarm.repeatEverySeconds;
    if (intervalSeconds)
      alarmRepeatTimer = setInterval(
        playActiveAlarmSound,
        intervalSeconds * 1000,
      );
  }

  function startAlarmSession(alarm) {
    if (activeAlarm) {
      pendingAlarms.push(alarm);
      return;
    }
    clearTimeout(previewAlarmTimer);
    activeAlarm = alarm;
    renderRingingAlarm();
    playActiveAlarmSound();
    startAlarmRepeatTimer(alarm);
    if (!alarm.repeatUntilDismissed)
      alarmDurationTimer = setTimeout(
        dismissActiveAlarm,
        alarm.durationSeconds * 1000,
      );
  }

  function startNextPendingAlarm() {
    const next = pendingAlarms.shift();
    if (next) startAlarmSession(next);
  }

  function dismissActiveAlarm() {
    stopAlarmPlayback();
    activeAlarm = null;
    renderRingingAlarm();
    if (pendingAlarms.length) startNextPendingAlarm();
    else $("#enablePrayerNotifications")?.focus();
  }

  function snoozeActiveAlarm() {
    if (!activeAlarm) return;
    const snoozedAlarm = { ...activeAlarm, snoozed: true };
    stopAlarmPlayback();
    activeAlarm = null;
    renderRingingAlarm();
    clearTimeout(alarmSnoozeTimer);
    alarmSnoozeTimer = setTimeout(
      () => startAlarmSession(snoozedAlarm),
      state.prayerAlerts.snoozeMinutes * 60000,
    );
    startNextPendingAlarm();
  }

  function stopActiveAlarmSound() {
    if (!activeAlarm) return;
    stopAlarmPlayback();
    $("#prayerAlarmRingingStatus").textContent =
      "Sound stopped. Dismiss the alarm when you are ready.";
  }

  function announceCustomPrayerAlarm(alarm, dateKey) {
    toast(`${alarm.prayer} custom alarm.`);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(`${alarm.prayer} alarm`, {
          body: `Your ${alarm.prayer} alarm is scheduled for ${alarm.time}.`,
          tag: `roohi-hub-custom-prayer-${dateKey}-${alarm.id}`,
        });
      } catch (error) {
        console.error("Could not display custom prayer notification:", error);
      }
    }
    startAlarmSession({
      title: `${alarm.prayer} custom`,
      sound: alarm.sound,
      volume: alarm.volume,
      repeatEverySeconds: alarm.repeatEverySeconds,
      durationSeconds: alarm.durationSeconds,
      repeatUntilDismissed: alarm.repeatUntilDismissed,
    });
  }

  function announcePrayer(name, timeZone) {
    const settings = state.prayerAlerts.prayers[name];
    const alertStatus = $("#prayerAlertStatus");
    toast(`${name} time has begun.`);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(`${name} prayer time`, {
          body: `It is time for ${name}.`,
          tag: `roohi-hub-prayer-${name}`,
        });
      } catch (error) {
        console.error("Could not display prayer notification:", error);
        toast("Prayer notification could not be displayed.");
      }
    }
    if (hasPrayerAlarmsPage && settings.enabled) {
      startAlarmSession({ title: name, ...settings });
    }
    if (alertStatus)
      alertStatus.textContent = `Reminder sent for ${name} · ${timeZone || "local time"}`;
  }

  function getControlValue(control) {
    if (control.type === "checkbox") return control.checked;
    if (control.type === "range" || control.type === "number")
      return Number(control.value);
    return control.value;
  }

  function updateAlarmSetting(control) {
    const field = control.dataset.prayerField || control.dataset.alarmField;
    const rawValue = getControlValue(control);
    const value = ["volume", "repeatEverySeconds", "durationSeconds"].includes(field)
      ? Number(rawValue)
      : rawValue;
    if (control.dataset.prayer && control.dataset.prayerField) {
      state.prayerAlerts.prayers[control.dataset.prayer][
        control.dataset.prayerField
      ] = value;
    } else if (control.dataset.alarmId && control.dataset.alarmField) {
      const alarm = state.prayerAlerts.alarms.find(
        (entry) => entry.id === control.dataset.alarmId,
      );
      if (!alarm) return;
      alarm[control.dataset.alarmField] = value;
      const summary = control.closest(".prayer-alarm-row")?.querySelector(
        ".prayer-alarm-details span",
      );
      if (summary)
        summary.textContent = `${alarm.time} · ${getSoundLabel(alarm.sound)}`;
    } else {
      return;
    }
    save();
    if (control.dataset.prayerField === "enabled")
      renderPrayerAlarmSettings();
    if (control.dataset.alarmField === "enabled")
      renderCustomPrayerAlarms();
  }

  function previewAlarmControl(button) {
    const label = button.closest("label");
    const select = label?.querySelector("[data-sound-select]");
    const host = button.closest(".prayer-individual-card, .prayer-custom-alarm-controls");
    const volume = host?.querySelector('[data-prayer-field="volume"], [data-alarm-field="volume"]');
    const sound = select?.value || button.dataset.sound || "audio-soft-adhan";
    previewAlarmSound(sound, volume ? Number(volume.value) : 70, button);
  }

  function fillCustomAlarmForm() {
    const prayer = $("#prayerAlarmPrayer").value;
    const existing = state.prayerAlerts.alarms.find(
      (alarm) => alarm.prayer === prayer,
    );
    const settings = existing || state.prayerAlerts.prayers[prayer];
    $("#prayerAlarmTime").value = existing?.time || "";
    $("#prayerAlarmSound").value = settings.sound;
    $("#prayerAlarmVolume").value = settings.volume;
    $("#prayerAlarmVolumeOutput").textContent = `${settings.volume}%`;
    $("#prayerAlarmRepeat").value = String(settings.repeatEverySeconds);
    $("#prayerAlarmDuration").value = String(settings.durationSeconds);
    $("#prayerAlarmRepeatUntilDismissed").checked =
      settings.repeatUntilDismissed;
  }

  function focusLinkedPrayerSetting() {
    const requestedPrayer = new URLSearchParams(window.location.search).get("prayer");
    if (!PRAYERS.includes(requestedPrayer)) return;
    const card = $$(".prayer-individual-card").find(
      (item) =>
        item.querySelector(".prayer-individual-heading strong")?.textContent ===
        requestedPrayer,
    );
    if (!card) return;
    card.classList.add("is-linked-prayer");
    window.setTimeout(() => {
      if (!isActive || !card.isConnected) return;
      card.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    }, 120);
  }

  function setupPrayerAlarms() {
    if (!hasPrayerAlarmsPage) return;
    $("#prayerSoundEnabled").checked = state.prayerAlerts.soundEnabled;
    $("#prayerSnoozeMinutes").value = String(state.prayerAlerts.snoozeMinutes);
    renderPrayerAlarmSettings();
    focusLinkedPrayerSetting();
    renderCustomPrayerAlarms();
    refreshSoundSelects();
    fillCustomAlarmForm();
    loadAdhanLibrary();

    $("#prayerSoundEnabled").addEventListener("change", (event) => {
      state.prayerAlerts.soundEnabled = event.target.checked;
      save();
      if (!event.target.checked) {
        clearInterval(alarmRepeatTimer);
        alarmRepeatTimer = null;
        stopAlarmAudioSource();
        if (activeAlarm)
          $("#prayerAlarmRingingStatus").textContent =
            "Sound alerts are off. Dismiss or snooze this alarm.";
      } else if (activeAlarm) {
        playActiveAlarmSound();
        startAlarmRepeatTimer(activeAlarm);
      }
    });
    $("#prayerSnoozeMinutes").addEventListener("change", (event) => {
      state.prayerAlerts.snoozeMinutes = Number(event.target.value);
      save();
      renderRingingAlarm();
    });

    const prayerSettings = $("#prayerIndividualSettings");
    prayerSettings.addEventListener("change", (event) => {
      const control = event.target.closest("[data-prayer-field]");
      if (control) updateAlarmSetting(control);
    });
    prayerSettings.addEventListener("click", (event) => {
      const preview = event.target.closest("[data-preview-sound]");
      if (preview) previewAlarmControl(preview);
    });
    $("#prayerAlarmList").addEventListener("change", (event) => {
      const control = event.target.closest("[data-alarm-field]");
      if (control) updateAlarmSetting(control);
    });
    $("#prayerAlarmList").addEventListener("click", (event) => {
      const preview = event.target.closest("[data-preview-sound]");
      if (preview) {
        previewAlarmControl(preview);
        return;
      }
      const remove = event.target.closest("[data-remove-alarm]");
      if (remove) {
        state.prayerAlerts.alarms = state.prayerAlerts.alarms.filter(
          (alarm) => alarm.id !== remove.dataset.removeAlarm,
        );
        save();
        renderCustomPrayerAlarms();
        fillCustomAlarmForm();
        toast("Custom prayer alarm removed.");
      }
    });
    $("#prayerAdhanLibrary").addEventListener("click", (event) => {
      const remove = event.target.closest("[data-remove-adhan]");
      if (remove) removeAdhanRecording(remove.dataset.removeAdhan);
    });
    $("#prayerAdhanFile").addEventListener("change", (event) => {
      importAdhanRecording(event.target.files[0]);
      event.target.value = "";
    });

    $("#prayerAlarmPrayer").addEventListener("change", fillCustomAlarmForm);
    $("#prayerAlarmVolume").addEventListener("input", (event) => {
      $("#prayerAlarmVolumeOutput").textContent = `${event.target.value}%`;
    });
    $("#testPrayerAlarmSound").addEventListener("click", () => {
      previewAlarmSound(
        $("#prayerAlarmSound").value,
        Number($("#prayerAlarmVolume").value),
        $("#testPrayerAlarmSound"),
      );
    });
    $("#prayerAlarmForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const prayer = $("#prayerAlarmPrayer").value;
      const time = $("#prayerAlarmTime").value;
      if (!PRAYERS.includes(prayer) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        toast("Choose a prayer and a valid alarm time.");
        return;
      }
      try {
        await prepareAlarmAudio();
      } catch (error) {
        console.error("Could not enable prayer alarm sound:", error);
        $("#prayerSoundStatus").textContent =
          "Tap Preview to allow alarm playback on this device.";
      }

      const existing = state.prayerAlerts.alarms.find(
        (alarm) => alarm.prayer === prayer,
      );
      const config = normalizeAlarmSettings(
        {
          sound: $("#prayerAlarmSound").value,
          volume: $("#prayerAlarmVolume").value,
          repeatEverySeconds: $("#prayerAlarmRepeat").value,
          durationSeconds: $("#prayerAlarmDuration").value,
          repeatUntilDismissed: $("#prayerAlarmRepeatUntilDismissed").checked,
          enabled: true,
        },
        "audio-soft-adhan",
      );
      if (existing) {
        Object.assign(existing, config, { time });
      } else {
        state.prayerAlerts.alarms.push({
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          prayer,
          time,
          ...config,
        });
      }
      save();
      renderCustomPrayerAlarms();
      fillCustomAlarmForm();
      toast(`${prayer} custom alarm saved.`);
    });

    $("#snoozePrayerAlarm").addEventListener("click", snoozeActiveAlarm);
    $("#stopPrayerAlarm").addEventListener("click", stopActiveAlarmSound);
    $("#dismissPrayerAlarm").addEventListener("click", dismissActiveAlarm);
  }

  function tickPrayerSystem() {
    if (!prayerData) return;
    const now = Date.now();
    const timeZone = prayerData.meta?.timezone;
    const currentDateKey = dateKeyAtZone(timeZone);
    renderPrayerClock(timeZone);
    updateNextPrayer(prayerData.timings, timeZone);

    if (
      loadedPrayerDateKey !== currentDateKey &&
      now - lastDateRefreshAttemptAt >= 60000
    ) {
      lastDateRefreshAttemptAt = now;
      loadPrayerTimes(currentDateKey);
    }

    if (lastPrayerTickAt !== null) {
      const prayerDateKey = loadedPrayerDateKey || currentDateKey;
      PRAYERS.forEach((name) => {
        const target = zonedTimeToDate(
          prayerDateKey,
          cleanTime(prayerData.timings[name]),
          timeZone,
        );
        if (
          !target ||
          target.getTime() <= lastPrayerTickAt ||
          target.getTime() > now ||
          now - target.getTime() > 120000
        ) return;

        const alertKey = `${prayerDateKey}:${name}`;
        if (announcedPrayerTimes.has(alertKey)) return;
        announcedPrayerTimes.add(alertKey);
        announcePrayer(name, timeZone);
      });

      if (hasPrayerAlarmsPage) {
        state.prayerAlerts.alarms.forEach((alarm) => {
          if (!alarm.enabled) return;
          const target = zonedTimeToDate(prayerDateKey, alarm.time, timeZone);
          if (
            !target ||
            target.getTime() <= lastPrayerTickAt ||
            target.getTime() > now ||
            now - target.getTime() > 120000
          ) return;

          const alarmKey = `${prayerDateKey}:${alarm.id}:${alarm.time}`;
          if (announcedCustomAlarms.has(alarmKey)) return;
          announcedCustomAlarms.add(alarmKey);
          announceCustomPrayerAlarm(alarm, prayerDateKey);
        });
      }
    }

    lastPrayerTickAt = now;
  }

  function renderPrayerTimes(data) {
    const host = $("#prayerTimesGrid");
    const timeZone = data.meta?.timezone;
    if (!host) {
      updateNextPrayer(data.timings, timeZone);
      return;
    }
    clear(host);
    const names = [...PRAYERS, "Sunrise"];
    const icons = {
      Fajr: "◔",
      Dhuhr: "☼",
      Asr: "◒",
      Maghrib: "◑",
      Isha: "☾",
      Sunrise: "↗",
    };

    names.forEach((name) => {
      const card = document.createElement("div");
      card.className = "time-item";
      card.dataset.prayerTime = name;
      const icon = textNode("span", icons[name], "time-item-icon");
      icon.setAttribute("aria-hidden", "true");
      const details = document.createElement("span");
      details.className = "time-item-details";
      details.append(
        textNode("small", name),
        textNode("strong", cleanTime(data.timings[name]) || "—"),
      );
      card.append(icon, details);

      if (name !== "Sunrise") {
        const alarmLink = document.createElement("a");
        alarmLink.href = `/prayer-alarms?prayer=${encodeURIComponent(name)}`;
        alarmLink.className = "time-item-alarm";
        alarmLink.setAttribute("aria-label", `Manage ${name} alarm`);
        alarmLink.title = `Manage ${name} alarm`;
        const bell = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        bell.setAttribute("viewBox", "0 0 24 24");
        bell.setAttribute("fill", "none");
        bell.setAttribute("stroke", "currentColor");
        bell.setAttribute("stroke-width", "1.7");
        bell.setAttribute("stroke-linecap", "round");
        bell.setAttribute("stroke-linejoin", "round");
        bell.setAttribute("aria-hidden", "true");
        const bellPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        bellPath.setAttribute("d", "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4");
        bell.appendChild(bellPath);
        alarmLink.appendChild(bell);
        alarmLink.addEventListener("click", (event) => {
          if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) return;
          event.preventDefault();
          window.dispatchEvent(
            new CustomEvent("roohi:navigate", {
              detail: alarmLink.getAttribute("href"),
            }),
          );
        });
        card.appendChild(alarmLink);
      }
      host.appendChild(card);
    });

    updateNextPrayer(data.timings, timeZone);
  }

  async function loadPrayerTimes(requestedDateKey = null) {
    const requestId = ++prayerRequestId;
    const dateKey = requestedDateKey || dateKeyAtZone(prayerData?.meta?.timezone);
    const status = $("#prayerStatus");
    const alarmStatus = $("#alarmPrayerDataStatus");
    if (status) status.textContent = "Loading…";
    if (alarmStatus) alarmStatus.textContent = "Loading…";
    try {
      const result = await api(buildPrayerUrl(dateKey));
      if (!isActive || !hasPrayerSchedule || requestId !== prayerRequestId) return;
      const responseTimeZone = result.data.meta?.timezone;
      const dateAtLocation = dateKeyAtZone(responseTimeZone);
      if (dateAtLocation !== dateKey) {
        await loadPrayerTimes(dateAtLocation);
        return;
      }

      prayerData = result.data;
      loadedPrayerDateKey = dateKey;
      lastPrayerTickAt = Date.now();
      renderPrayerTimes(prayerData);
      renderPrayerClock(responseTimeZone);
      updateGregorianDate();
      updatePrayerNotificationButton();
      tickPrayerSystem();

      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = setInterval(tickPrayerSystem, 1000);

      const locationLabel = locationData
        ? "Your current device location"
        : `${state.prayerPreferences.city}, ${state.prayerPreferences.country}`;
      const locationText =
        `${locationLabel} · ${prayerData.meta?.timezone || "time zone unavailable"}`;
      const prayerLocation = $("#prayerLocationLabel");
      const alarmLocation = $("#alarmPrayerLocationLabel");
      if (prayerLocation) prayerLocation.textContent = locationText;
      if (alarmLocation) alarmLocation.textContent = locationText;
      if (status) status.textContent = "Updated";
      if (alarmStatus) alarmStatus.textContent = "Updated";

      if (prayerData.date?.hijri) {
        const h = prayerData.date.hijri;
        const hijriText = `${h.day} ${h.month.en} ${h.year} AH`;
        const prayerHijriDate = $("#prayerHijriDate");
        if (prayerHijriDate) prayerHijriDate.textContent = hijriText;
        const homeHijriDate = $("#hijriDate");
        if (homeHijriDate) homeHijriDate.textContent = hijriText;
      }
    } catch (error) {
      if (!isActive || !hasPrayerSchedule || requestId !== prayerRequestId) return;
      if (status) status.textContent = "Could not load";
      if (alarmStatus) alarmStatus.textContent = "Could not load";
      $("#prayerTimesGrid")?.replaceChildren(
        textNode(
          "div",
          `${error.message} Please check the location and try again.`,
          "empty-state",
        ),
      );
      const nextLabel = $("#nextPrayerLabel");
      const nextCountdown = $("#nextPrayerCountdown");
      const clock = $("#livePrayerClock");
      const clockZone = $("#livePrayerClockZone");
      const alertStatus = $("#prayerAlertStatus");
      if (nextLabel) nextLabel.textContent = "Next prayer: —";
      if (nextCountdown) nextCountdown.textContent = "--:--:--";
      if (clock) clock.textContent = "--:--:--";
      if (clockZone) clockZone.textContent = "Prayer timezone unavailable";
      if (alertStatus) alertStatus.textContent = "Load prayer times to enable alerts";
      toast(error.message || "Prayer times could not be loaded.");
    }
  }

  function updatePrayerNotificationButton() {
    const button = $("#enablePrayerNotifications");
    const status = $("#prayerAlertStatus");
    if (!button || !status) return;

    if (typeof Notification === "undefined") {
      button.disabled = true;
      button.textContent = "Alerts unavailable";
      status.textContent = "This browser does not support notifications.";
      return;
    }

    if (Notification.permission === "granted") {
      button.disabled = true;
      button.textContent = "Alerts enabled";
      status.textContent = "Browser notifications are enabled.";
    } else if (Notification.permission === "denied") {
      button.disabled = true;
      button.textContent = "Alerts blocked";
      status.textContent = "Allow notifications in your browser settings to receive alerts.";
    } else {
      button.disabled = false;
      button.textContent = "Enable alerts";
      status.textContent = "Enable browser notifications for prayer-time alerts.";
    }
  }

  function savePrayerPreferencesFromControls() {
    state.prayerPreferences.city = $("#cityInput").value.trim();
    state.prayerPreferences.country = $("#countryInput").value.trim();
    state.prayerPreferences.method = $("#methodSelect").value;
    state.prayerPreferences.school = $("#schoolSelect").value;
    save();
  }

  if (hasPrayerPage) {
    $("#cityInput").value = state.prayerPreferences.city;
    $("#countryInput").value = state.prayerPreferences.country;
    $("#methodSelect").value = state.prayerPreferences.method;
    $("#schoolSelect").value = state.prayerPreferences.school;
  }

  if (hasPrayerAlarmsPage) setupPrayerAlarms();

  if (hasPrayerSchedule) {
    visibilityHandler = () => {
      if (!document.hidden) {
        if (hasPrayerPage) updatePrayerNotificationButton();
        tickPrayerSystem();
      }
    };
    document.addEventListener("visibilitychange", visibilityHandler);
  }

  if (hasPrayerPage) {
    $("#enablePrayerNotifications").addEventListener("click", async () => {
      if (typeof Notification === "undefined") {
        updatePrayerNotificationButton();
        return;
      }
      try {
        const permission = await Notification.requestPermission();
        updatePrayerNotificationButton();
        if (permission === "granted") {
          toast("Prayer-time notifications enabled.");
        } else if (permission === "denied") {
          toast("Notifications are blocked in your browser settings.");
        } else {
          toast("Notification permission was not granted.");
        }
      } catch (error) {
        console.error("Could not request prayer notification permission:", error);
        $("#prayerAlertStatus").textContent = "Notification permission could not be requested.";
        toast("Could not enable prayer notifications.");
      }
    });

    $("#searchCityBtn").addEventListener("click", () => {
      locationData = null;
      sharedPrayerCoordinates = null;
      savePrayerPreferencesFromControls();
      loadPrayerTimes();
    });

    ["cityInput", "countryInput"].forEach((id) => {
      $(`#${id}`).addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          locationData = null;
          sharedPrayerCoordinates = null;
          savePrayerPreferencesFromControls();
          loadPrayerTimes();
        }
      });
    });

    $("#useLocationBtn").addEventListener("click", async () => {
      $("#prayerStatus").textContent = "Finding location…";
      try {
        locationData = await getPosition();
        if (!isActive) return;
        sharedPrayerCoordinates = locationData;
        await loadPrayerTimes();
      } catch (error) {
        if (!isActive) return;
        $("#prayerStatus").textContent = "Location unavailable";
        toast(error.message);
      }
    });

    ["methodSelect", "schoolSelect"].forEach((id) => {
      $(`#${id}`).addEventListener("change", () => {
        savePrayerPreferencesFromControls();
        loadPrayerTimes();
      });
    });
  }

  /* ==========================================
   MUSLIM DAILY
   QIBLA NAVIGATOR - UPDATED JAVASCRIPT
   City + Country + Live Rotating Compass
========================================== */

  if ($("#qibla")) {
    qiblaCleanup = (() => {
    "use strict";

    /* ==========================================
     HTML ELEMENTS
  ========================================== */

    const $ = (id) => document.getElementById(id);

    const ui = {
      status: $("qiblaStatus"),
      statusText: $("qiblaStatusText"),

      city: $("qiblaCity"),
      country: $("qiblaCountry"),

      mode: $("qiblaModeText"),

      card: $("qiblaCard"),
      pointer: $("qiblaPointer"),

      instruction: $("qiblaInstruction"),

      bearing: $("qiblaValue"),
      cardinal: $("qiblaCardinal"),
      description: $("qiblaDescription"),

      coordinates: $("qiblaCoordinates"),
      heading: $("qiblaHeading"),
      distance: $("qiblaDistance"),
      alignment: $("qiblaAlignment"),

      locate: $("qiblaLocateBtn"),
      compass: $("qiblaCompassBtn"),

      manualForm: $("qiblaManualForm"),
      manualCity: $("qiblaManualCity"),
      manualCountry: $("qiblaManualCountry"),

      help: $("qiblaHelp"),
    };

    /* ==========================================
     CHECK HTML ELEMENTS
  ========================================== */

    if (Object.values(ui).some((element) => !element)) {
      return;
    }

    /* ==========================================
     KAABA LOCATION
  ========================================== */

    const KAABA = {
      latitude: 21.422487,
      longitude: 39.826206,
    };

    /* ==========================================
     COMPASS STATE
  ========================================== */

    let qiblaBearing = null;
    let phoneHeading = null;

    let compassActive = false;
    let compassHandler = null;
    let compassTimeout = null;

    let lastHeadingTime = 0;
    let locationRequestId = 0;

    /* ==========================================
     ANGLE HELPERS
  ========================================== */

    function normalizeAngle(angle) {
      return ((angle % 360) + 360) % 360;
    }

    function angleDifference(target, current) {
      return normalizeAngle(target - current + 180) - 180;
    }

    function smoothHeading(newHeading) {
      if (phoneHeading === null) {
        return normalizeAngle(newHeading);
      }

      const difference = angleDifference(newHeading, phoneHeading);

      return normalizeAngle(phoneHeading + difference * 0.25);
    }

    function getDirection(angle) {
      const directions = [
        "North",
        "North-East",
        "East",
        "South-East",
        "South",
        "South-West",
        "West",
        "North-West",
      ];

      return directions[Math.round(normalizeAngle(angle) / 45) % 8];
    }

    /* ==========================================
     QIBLA BEARING CALCULATION
  ========================================== */

    function calculateQibla(latitude, longitude) {
      const lat1 = (latitude * Math.PI) / 180;
      const lat2 = (KAABA.latitude * Math.PI) / 180;

      const deltaLongitude = ((KAABA.longitude - longitude) * Math.PI) / 180;

      const y = Math.sin(deltaLongitude) * Math.cos(lat2);

      const x =
        Math.cos(lat1) * Math.sin(lat2) -
        Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLongitude);

      const bearing = (Math.atan2(y, x) * 180) / Math.PI;

      return normalizeAngle(bearing);
    }

    /* ==========================================
     DISTANCE TO KAABA
  ========================================== */

    function calculateDistance(latitude, longitude) {
      const earthRadius = 6371;

      const lat1 = (latitude * Math.PI) / 180;
      const lat2 = (KAABA.latitude * Math.PI) / 180;

      const deltaLat = ((KAABA.latitude - latitude) * Math.PI) / 180;

      const deltaLon = ((KAABA.longitude - longitude) * Math.PI) / 180;

      const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;

      const c =
        2 *
        Math.atan2(Math.sqrt(Math.min(1, a)), Math.sqrt(Math.max(0, 1 - a)));

      return earthRadius * c;
    }

    /* ==========================================
     STATUS DISPLAY
  ========================================== */

    function setStatus(message, type = "idle") {
      ui.statusText.textContent = message;

      ui.status.classList.remove("is-live", "is-error");

      if (type === "live") {
        ui.status.classList.add("is-live");
      }

      if (type === "error") {
        ui.status.classList.add("is-error");
      }
    }

    function setInstruction(message) {
      ui.instruction.textContent = message;
    }

    /* ==========================================
     UPDATE CITY AND COUNTRY DISPLAY
  ========================================== */

    function updatePlaceName(city, country) {
      ui.city.textContent = city || "Unknown location";

      ui.country.textContent = country || "Country unavailable";
    }

    /* ==========================================
     COMPASS DISPLAY
  ========================================== */

    function updateCompass() {
      if (qiblaBearing === null) {
        return;
      }

      const heading = phoneHeading ?? 0;

      /* Rotate compass rose according to phone direction */

      ui.card.style.transform = `rotate(${-heading}deg)`;

      /* Rotate pointer towards Qibla */

      const relativeBearing = normalizeAngle(qiblaBearing - heading);

      ui.pointer.style.transform = `rotate(${relativeBearing}deg)`;

      /* Static compass mode */

      if (phoneHeading === null) {
        ui.mode.textContent = "STATIC MODE";

        ui.heading.textContent = "Not active";

        ui.alignment.textContent = "Static bearing";

        ui.alignment.classList.remove("is-aligned");

        setInstruction(
          `Qibla direction is ${qiblaBearing.toFixed(1)}°. Enable Live Compass for phone alignment.`,
        );

        return;
      }

      /* Live compass mode */

      ui.mode.textContent = "LIVE NAVIGATION";

      const difference = angleDifference(qiblaBearing, phoneHeading);

      const remaining = Math.abs(difference);

      ui.heading.textContent = `${phoneHeading.toFixed(1)}° ${getDirection(phoneHeading)}`;

      /* Check Qibla alignment */

      if (remaining <= 5) {
        ui.alignment.textContent = "Facing Qibla ✓";

        ui.alignment.classList.add("is-aligned");

        setInstruction(
          "You are approximately facing the Qibla. Keep your phone steady.",
        );
      } else {
        const direction = difference > 0 ? "RIGHT" : "LEFT";

        ui.alignment.textContent = `Turn ${direction} ${Math.round(remaining)}°`;

        ui.alignment.classList.remove("is-aligned");

        setInstruction(
          `Turn ${direction.toLowerCase()} approximately ${Math.round(remaining)}° to face the Qibla.`,
        );
      }
    }

    /* ==========================================
     APPLY LOCATION AND CALCULATE QIBLA
  ========================================== */

    function applyLocation(latitude, longitude) {
      qiblaBearing = calculateQibla(latitude, longitude);

      const distance = calculateDistance(latitude, longitude);

      ui.bearing.textContent = `${qiblaBearing.toFixed(1)}°`;

      ui.cardinal.textContent = getDirection(qiblaBearing);

      ui.coordinates.textContent = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

      ui.distance.textContent = `${Math.round(distance).toLocaleString()} km`;

      ui.description.textContent = `The direction to the Kaaba is ${qiblaBearing.toFixed(1)}° clockwise from true north.`;

      ui.compass.disabled = false;

      updateCompass();

      setStatus(
        compassActive ? "Live compass active" : "Qibla calculated",
        compassActive ? "live" : "idle",
      );
    }

    /* ==========================================
     NORMALIZE PLACE NAMES
  ========================================== */

    function normalizePlaceName(value) {
      return String(value)
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");
    }

    /* ==========================================
     SEARCH CITY AND COUNTRY
  ========================================== */

    async function findCityCoordinates(city, country) {
      const endpoint = new URL(
        "https://geocoding-api.open-meteo.com/v1/search",
      );

      endpoint.searchParams.set("name", city);
      endpoint.searchParams.set("count", "10");
      endpoint.searchParams.set("language", "en");
      endpoint.searchParams.set("format", "json");

      const response = await fetch(endpoint.toString());

      if (!response.ok) {
        throw new Error("Location search service is unavailable. Try again.");
      }

      const data = await response.json();

      const results = data.results || [];

      if (results.length === 0) {
        throw new Error("City not found. Please check the city name.");
      }

      const requestedCity = normalizePlaceName(city);
      const requestedCountry = normalizePlaceName(country);

      /* Filter locations by country */

      const countryMatches = results.filter((place) => {
        const resultCountry = normalizePlaceName(place.country || "");

        const resultCountryCode = normalizePlaceName(place.country_code || "");

        return (
          resultCountry === requestedCountry ||
          resultCountryCode === requestedCountry
        );
      });

      if (countryMatches.length === 0) {
        throw new Error(
          "City not found in this country. Please enter the full country name.",
        );
      }

      /* Prefer an exact city name match */

      const selectedPlace =
        countryMatches.find(
          (place) => normalizePlaceName(place.name) === requestedCity,
        ) || countryMatches[0];

      if (
        !Number.isFinite(selectedPlace.latitude) ||
        !Number.isFinite(selectedPlace.longitude)
      ) {
        throw new Error("Coordinates could not be retrieved for this city.");
      }

      return {
        city: selectedPlace.name,
        country: selectedPlace.country,
        latitude: selectedPlace.latitude,
        longitude: selectedPlace.longitude,
      };
    }

    /* ==========================================
     REVERSE GEOCODING FOR GPS
  ========================================== */

    async function getCityAndCountry(latitude, longitude) {
      const endpoint = new URL(
        "https://api.bigdatacloud.net/data/reverse-geocode-client",
      );

      endpoint.searchParams.set("latitude", String(latitude));

      endpoint.searchParams.set("longitude", String(longitude));

      endpoint.searchParams.set("localityLanguage", "en");

      const response = await fetch(endpoint.toString());

      if (!response.ok) {
        throw new Error("Could not retrieve city and country.");
      }

      const data = await response.json();

      return {
        city:
          data.city ||
          data.locality ||
          data.principalSubdivision ||
          "Area unavailable",

        country: data.countryName || "Country unavailable",
      };
    }

    /* ==========================================
     GET CURRENT GPS LOCATION
  ========================================== */

    function getLocation() {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Your browser does not support GPS location."));

          return;
        }

        if (!window.isSecureContext) {
          reject(new Error("Location requires HTTPS or localhost."));

          return;
        }

        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            });
          },

          (error) => {
            const messages = {
              1: "Location permission denied. Please allow location access.",
              2: "Your location could not be determined.",
              3: "Location request timed out. Please try again.",
            };

            reject(
              new Error(
                messages[error.code] || "Unable to detect your location.",
              ),
            );
          },

          {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          },
        );
      });
    }

    /* ==========================================
     FIND MY LOCATION BUTTON
  ========================================== */

    async function findMyLocation() {
      const requestId = ++locationRequestId;

      ui.locate.disabled = true;

      ui.locate.textContent = "Finding Location...";

      setStatus("Detecting your location");

      setInstruction("Please allow location permission in your browser.");

      try {
        const position = await getLocation();

        if (requestId !== locationRequestId) {
          return;
        }

        const latitude = position.latitude;
        const longitude = position.longitude;

        applyLocation(latitude, longitude);

        ui.city.textContent = "Finding city...";
        ui.country.textContent = "Finding country...";

        ui.help.textContent =
          "Your GPS location was detected. Retrieving your city and country.";

        /* Get the city and country from GPS coordinates */

        try {
          const place = await getCityAndCountry(latitude, longitude);

          if (requestId !== locationRequestId) {
            return;
          }

          updatePlaceName(place.city, place.country);

          ui.help.textContent =
            "Your current city, country and Qibla direction have been detected.";
        } catch {
          updatePlaceName("City unavailable", "Country unavailable");

          ui.help.textContent =
            "Qibla was calculated, but city and country information could not be retrieved.";
        }

        setStatus("Location detected successfully");
      } catch (error) {
        if (requestId !== locationRequestId) {
          return;
        }

        setStatus("Location unavailable", "error");

        setInstruction(error.message);

        ui.description.textContent = error.message;

        updatePlaceName("Location unavailable", "Please allow location access");
      } finally {
        if (requestId === locationRequestId) {
          ui.locate.disabled = false;

          ui.locate.innerHTML = "<span>⌖</span> Find My Location";
        }
      }
    }

    ui.locate.addEventListener("click", findMyLocation);

    /* ==========================================
     MANUAL CITY AND COUNTRY FORM
  ========================================== */

    ui.manualForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const city = ui.manualCity.value.trim();
      const country = ui.manualCountry.value.trim();

      if (!city || !country) {
        setInstruction("Please enter both city name and country name.");

        return;
      }

      const requestId = ++locationRequestId;

      const submitButton = ui.manualForm.querySelector('button[type="submit"]');

      if (!submitButton) {
        return;
      }

      const originalButtonText = submitButton.textContent;

      submitButton.disabled = true;

      submitButton.textContent = "Searching Location...";

      setStatus("Searching city and country");

      setInstruction(`Searching for ${city}, ${country}...`);

      try {
        /* Convert the entered city and country into coordinates */

        const place = await findCityCoordinates(city, country);

        if (requestId !== locationRequestId) {
          return;
        }

        /* Calculate the Qibla using the retrieved coordinates */

        applyLocation(place.latitude, place.longitude);

        updatePlaceName(place.city, place.country);

        ui.help.textContent =
          "Qibla direction calculated using your selected city and country.";

        setStatus("Manual location applied");

        setInstruction(
          `Showing Qibla direction for ${place.city}, ${place.country}.`,
        );
      } catch (error) {
        if (requestId !== locationRequestId) {
          return;
        }

        setStatus("Location search failed", "error");

        setInstruction(error.message);

        ui.help.textContent = error.message;
      } finally {
        if (requestId === locationRequestId) {
          submitButton.disabled = false;

          submitButton.textContent = originalButtonText;
        }
      }
    });

    /* ==========================================
     SCREEN ORIENTATION
  ========================================== */

    function getScreenAngle() {
      if (
        window.screen?.orientation &&
        Number.isFinite(window.screen.orientation.angle)
      ) {
        return window.screen.orientation.angle;
      }

      return typeof window.orientation === "number" ? window.orientation : 0;
    }

    /* ==========================================
     HANDLE PHONE COMPASS
  ========================================== */

    function handleOrientation(event) {
      let heading = null;

      /* iPhone Safari compass heading */

      if (
        typeof event.webkitCompassHeading === "number" &&
        Number.isFinite(event.webkitCompassHeading)
      ) {
        heading = event.webkitCompassHeading;
      } else if (
        /* Absolute device orientation */
        (event.absolute === true ||
          event.type === "deviceorientationabsolute") &&
        typeof event.alpha === "number" &&
        Number.isFinite(event.alpha)
      ) {
        heading = 360 - event.alpha + getScreenAngle();
      }

      /* Ignore unsupported relative readings */

      if (heading === null) {
        return;
      }

      const now = Date.now();

      if (now - lastHeadingTime < 30) {
        return;
      }

      lastHeadingTime = now;

      phoneHeading = smoothHeading(heading);

      /* Clear timeout once sensor data arrives */

      if (compassTimeout) {
        clearTimeout(compassTimeout);
        compassTimeout = null;
      }

      setStatus("Live compass active", "live");

      updateCompass();
    }

    /* ==========================================
     STOP LIVE COMPASS
  ========================================== */

    function stopCompass() {
      if (compassHandler) {
        window.removeEventListener("deviceorientation", compassHandler, true);

        window.removeEventListener(
          "deviceorientationabsolute",
          compassHandler,
          true,
        );
      }

      if (compassTimeout) {
        clearTimeout(compassTimeout);
        compassTimeout = null;
      }

      compassHandler = null;

      compassActive = false;

      phoneHeading = null;

      lastHeadingTime = 0;

      ui.compass.innerHTML = "<span>🧭</span> Enable Live Compass";

      if (qiblaBearing !== null) {
        updateCompass();

        setStatus("Qibla calculated · Compass off");
      } else {
        setStatus("Waiting for location");
      }

      ui.help.textContent =
        "Live compass stopped. Your calculated Qibla direction is still available.";
    }

    /* ==========================================
     ENABLE LIVE COMPASS
  ========================================== */

    async function enableCompass() {
      if (qiblaBearing === null) {
        setInstruction(
          "Find your location or select a city and country first.",
        );

        return;
      }

      if (!window.isSecureContext) {
        setInstruction(
          "Open your website through HTTPS or localhost to access phone sensors.",
        );

        return;
      }

      if (typeof DeviceOrientationEvent === "undefined") {
        setInstruction(
          "Your browser does not support phone compass sensors. Static Qibla direction is still available.",
        );

        return;
      }

      ui.compass.disabled = true;

      try {
        /* Request permission on supported iPhones */

        if (typeof DeviceOrientationEvent.requestPermission === "function") {
          const permission = await DeviceOrientationEvent.requestPermission();

          if (permission !== "granted") {
            throw new Error("Compass sensor permission was not granted.");
          }
        }

        phoneHeading = null;

        lastHeadingTime = 0;

        compassHandler = handleOrientation;

        compassActive = true;

        /* Listen for device orientation */

        window.addEventListener("deviceorientation", compassHandler, true);

        window.addEventListener(
          "deviceorientationabsolute",
          compassHandler,
          true,
        );

        ui.compass.innerHTML = "<span>◉</span> Stop Live Compass";

        ui.mode.textContent = "CONNECTING SENSOR";

        setStatus("Waiting for compass sensor");

        setInstruction("Keep your phone steady and rotate it slowly.");

        ui.help.textContent =
          "Move your phone gently. Sensor availability depends on your device and browser.";

        /* Check for missing sensor readings */

        compassTimeout = setTimeout(() => {
          if (phoneHeading === null) {
            stopCompass();

            setStatus("Compass sensor unavailable", "error");

            setInstruction(
              "No absolute compass reading received. Static Qibla direction is still available.",
            );
          }
        }, 12000);
      } catch (error) {
        stopCompass();

        setStatus("Compass permission unavailable", "error");

        setInstruction(error.message);
      } finally {
        ui.compass.disabled = false;
      }
    }

    /* ==========================================
     LIVE COMPASS BUTTON
  ========================================== */

    ui.compass.addEventListener("click", () => {
      if (compassActive) {
        stopCompass();
      } else {
        enableCompass();
      }
    });

    /* ==========================================
     SCREEN ROTATION UPDATE
  ========================================== */

    function handleOrientationChange() {
      if (phoneHeading !== null) {
        updateCompass();
      }
    }

    window.addEventListener("orientationchange", handleOrientationChange);

    /* ==========================================
     CLEANUP
  ========================================== */

    window.addEventListener("pagehide", stopCompass);

    /* ==========================================
     INITIAL DISPLAY
  ========================================== */

    setStatus("Waiting for location");

    updatePlaceName("Location not detected", "Find your location to continue");

    ui.mode.textContent = "STATIC MODE";

    ui.bearing.textContent = "--.-°";

    ui.cardinal.textContent = "Not calculated";

    ui.coordinates.textContent = "Not available";

    ui.heading.textContent = "Not active";

    ui.distance.textContent = "-- km";

    ui.alignment.textContent = "Waiting";

    ui.description.textContent =
      "Find your location to calculate the direction of the Kaaba.";

    ui.compass.disabled = true;

    setInstruction("Tap Find My Location to get started.");

    ui.help.textContent =
      "You can use GPS or enter just your city and country manually.";

    return () => {
      stopCompass();
      window.removeEventListener("orientationchange", handleOrientationChange);
      window.removeEventListener("pagehide", stopCompass);
    };
    })();
  }

  // ------------------------------
  // Digital Quran — full Surah + individual Ayah playback
  // Full Surah audio: one continuous file from Al Quran Cloud CDN.
  // Individual Ayah audio: existing ayah-by-ayah CDN endpoint.
  // ------------------------------
  const SURAH_AUDIO =
    "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy";

  let activeAudioMode = "idle"; // idle | surah | ayah
  let activeAyahButton = null;
  let quranPlayer = null;

  function translationEdition() {
    return $("#quranLanguage").value === "ur" ? "ur.jalandhry" : "en.sahih";
  }

  function setupQuranPlaybackUI() {
    const player = $("#quranAudio");
    if (!player) return;
    quranPlayer = player;

    player.setAttribute("aria-label", "Quran recitation audio player");

    // Build the extra controls in JavaScript so no additional HTML is required.
    if (!$("#quranPlaybackActions")) {
      const toolbar = document.createElement("div");
      toolbar.id = "quranPlaybackActions";
      toolbar.className = "quran-player-actions";

      const fullButton = document.createElement("button");
      fullButton.id = "playFullSurahBtn";
      fullButton.type = "button";
      fullButton.className = "primary-button";
      fullButton.textContent = "▶ Play Full Surah";
      fullButton.disabled = true;
      fullButton.title = "Play the selected Surah as one continuous recitation";

      const stopButton = document.createElement("button");
      stopButton.id = "stopQuranAudioBtn";
      stopButton.type = "button";
      stopButton.className = "outline-button";
      stopButton.textContent = "■ Stop";
      stopButton.disabled = true;

      const status = document.createElement("span");
      status.id = "quranPlaybackStatus";
      status.className = "quran-player-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.textContent =
        "Select a Surah, then choose full Surah or an individual Ayah.";

      toolbar.append(fullButton, stopButton, status);
      player.parentNode.insertBefore(toolbar, player);

      fullButton.addEventListener("click", playFullSurah);
      stopButton.addEventListener("click", () =>
        stopQuranAudio("Playback stopped."),
      );
    }

    player.addEventListener("play", () => {
      $("#stopQuranAudioBtn").disabled = false;
      if (activeAudioMode === "surah" && currentSurah) {
        setQuranPlaybackStatus(
          `Playing complete Surah ${currentSurah.name} · Mishary Alafasy`,
        );
      } else if (activeAudioMode === "ayah") {
        setQuranPlaybackStatus("Playing selected Ayah…");
      }
    });

    player.addEventListener("pause", () => {
      if (activeAudioMode !== "idle" && !player.ended) {
        setQuranPlaybackStatus(
          "Playback paused. Press play on the audio player to continue.",
        );
      }
    });

    player.addEventListener("ended", () => {
      const finishedMode = activeAudioMode;
      const finishedName = currentSurah?.name || "Surah";
      activeAudioMode = "idle";
      clearActiveAyah();
      $("#stopQuranAudioBtn").disabled = true;
      $("#playFullSurahBtn").textContent = "▶ Play Full Surah";

      if (finishedMode === "surah") {
        setQuranPlaybackStatus(
          `Alhamdulillah! Complete Surah ${finishedName} finished.`,
        );
      } else if (finishedMode === "ayah") {
        setQuranPlaybackStatus("Ayah recitation finished.");
      }
    });

    player.addEventListener("error", () => {
      if (activeAudioMode !== "idle") {
        activeAudioMode = "idle";
        $("#stopQuranAudioBtn").disabled = true;
        $("#playFullSurahBtn").textContent = "▶ Play Full Surah";
        setQuranPlaybackStatus(
          "Audio could not load. Check your internet connection and try again.",
        );
        toast("Quran audio could not be loaded.");
      }
    });
  }

  function setQuranPlaybackStatus(message) {
    const status = $("#quranPlaybackStatus");
    if (status) status.textContent = message;
  }

  function clearActiveAyah() {
    $$(".ayah-card.is-playing").forEach((card) => {
      card.classList.remove("is-playing");
    });

    if (activeAyahButton) {
      activeAyahButton.textContent = "▶ Listen";
      activeAyahButton.classList.remove("is-playing");
      activeAyahButton = null;
    }
  }

  function stopQuranAudio(message = "Playback stopped.") {
    const player = quranPlayer || $("#quranAudio");
    if (!player) return;

    // Change mode before pause() so the pause handler does not show a false state.
    activeAudioMode = "idle";
    player.pause();
    player.removeAttribute("src");
    player.load();
    clearActiveAyah();

    if ($("#stopQuranAudioBtn")) $("#stopQuranAudioBtn").disabled = true;
    if ($("#playFullSurahBtn"))
      $("#playFullSurahBtn").textContent = "▶ Play Full Surah";

    setQuranPlaybackStatus(message);
  }

  async function loadSurahCatalog() {
    const select = $("#surahSelect");
    try {
      const result = await api(`${QURAN}/surah`);
      if (!$("#quran")) return;
      clear(select);
      result.data.forEach((surah) => {
        const option = document.createElement("option");
        option.value = String(surah.number);
        option.textContent = `${surah.number}. ${surah.englishName} (${surah.name})`;
        select.appendChild(option);
      });
      select.value = "1";
      await loadSurah(1);
    } catch (error) {
      const host = $("#quranAyahs");
      if (!host) return;
      host.replaceChildren(
        textNode(
          "div",
          `Quran catalogue could not load: ${error.message}`,
          "empty-state",
        ),
      );
      setQuranPlaybackStatus(
        "Quran catalogue unavailable. Check your internet connection.",
      );
    }
  }

  async function loadSurah(number) {
    const requestId = ++surahRequestId;
    const host = $("#quranAyahs");
    if (!host) return;

    stopQuranAudio(
      "Surah changed. Choose full Surah or an individual Ayah to listen.",
    );
    host.replaceChildren(textNode("div", "Loading Surah…", "empty-state"));
    $("#loadSurahBtn").disabled = true;
    $("#playFullSurahBtn").disabled = true;

    try {
      const translation = translationEdition();
      const [arabicResult, translationResult] = await Promise.all([
        api(`${QURAN}/surah/${number}/quran-uthmani`),
        api(`${QURAN}/surah/${number}/${translation}`),
      ]);
      if (requestId !== surahRequestId) return;

      const arabic = arabicResult.data;
      const translated = translationResult.data;
      currentSurah = {
        number: Number(number),
        name: arabic.englishName,
        arabicName: arabic.name,
        ayahs: arabic.ayahs,
      };

      $("#surahTitle").textContent = `${arabic.englishName} · ${arabic.name}`;
      $("#surahMeta").textContent =
        `${arabic.englishNameTranslation || ""} · ${arabic.numberOfAyahs} Ayahs · ${arabic.revelationType || ""}`;
      $("#playFullSurahBtn").disabled = false;
      $("#playFullSurahBtn").textContent =
        `▶ Play Full Surah (${arabic.numberOfAyahs} Ayahs)`;
      setQuranPlaybackStatus(
        `Selected ${arabic.englishName}. Play the complete Surah or choose Listen beside any Ayah.`,
      );
      clear(host);

      arabic.ayahs.forEach((ayah, index) => {
        const translationAyah = translated.ayahs?.[index];
        const card = document.createElement("article");
        card.className = "ayah-card";

        const bookmarkId = `${number}:${ayah.numberInSurah}`;
        card.dataset.ayahKey = bookmarkId;

        const top = document.createElement("div");
        top.className = "ayah-topline";
        top.appendChild(textNode("span", ayah.numberInSurah, "ayah-number"));

        const actions = document.createElement("div");
        actions.className = "ayah-actions";

        const listen = textNode("button", "▶ Listen");
        listen.type = "button";
        listen.setAttribute(
          "aria-label",
          `Listen to Ayah ${ayah.numberInSurah}`,
        );
        listen.addEventListener("click", () => {
          playAyah(ayah.number, bookmarkId, listen);
        });

        const favorite = textNode(
          "button",
          isFavorite("ayah", bookmarkId) ? "★ Saved" : "☆ Save",
        );
        favorite.type = "button";
        favorite.addEventListener("click", () =>
          toggleFavorite(
            {
              type: "ayah",
              id: bookmarkId,
              title: `${arabic.englishName} ${ayah.numberInSurah}`,
              content: ayah.text,
              translation: translationAyah?.text || "",
              source: `Quran ${number}:${ayah.numberInSurah}`,
            },
            favorite,
          ),
        );

        actions.append(listen, favorite);
        top.appendChild(actions);
        card.appendChild(top);
        card.appendChild(textNode("p", ayah.text, "ayah-arabic"));

        if (translationAyah?.text) {
          card.appendChild(
            textNode("p", translationAyah.text, "ayah-translation"),
          );
        }

        host.appendChild(card);
      });
    } catch (error) {
      if (requestId === surahRequestId) {
        host.replaceChildren(
          textNode(
            "div",
            `Could not load this Surah: ${error.message}. Check your internet connection and try again.`,
            "empty-state",
          ),
        );
        setQuranPlaybackStatus("Surah could not be loaded.");
      }
    } finally {
      if (requestId === surahRequestId) $("#loadSurahBtn").disabled = false;
    }
  }

  async function playFullSurah() {
    if (!currentSurah) {
      toast("Please select a Surah first.");
      return;
    }

    const player = $("#quranAudio");
    const surah = currentSurah;
    const url = `${SURAH_AUDIO}/${surah.number}.mp3`;

    activeAudioMode = "surah";
    clearActiveAyah();
    player.pause();
    player.src = url;
    player.load();

    $("#playFullSurahBtn").textContent = "▶ Restart Full Surah";
    $("#stopQuranAudioBtn").disabled = false;
    setQuranPlaybackStatus(`Loading complete Surah ${surah.name}…`);

    try {
      await player.play();
    } catch {
      activeAudioMode = "idle";
      $("#stopQuranAudioBtn").disabled = true;
      $("#playFullSurahBtn").textContent =
        `▶ Play Full Surah (${surah.ayahs.length} Ayahs)`;
      setQuranPlaybackStatus(
        "Playback did not start. Press play on the audio player or try again.",
      );
      toast("Tap Play Full Surah again to start recitation.");
    }
  }

  async function playAyah(globalNumber, ayahKey, button) {
    const player = $("#quranAudio");

    activeAudioMode = "ayah";
    clearActiveAyah();

    activeAyahButton = button;
    button.textContent = "▶ Playing";
    button.classList.add("is-playing");

    const card = button.closest(".ayah-card");
    if (card) card.classList.add("is-playing");

    player.pause();
    player.src = `${QURAN_AUDIO}/${globalNumber}.mp3`;
    player.load();

    $("#stopQuranAudioBtn").disabled = false;
    $("#playFullSurahBtn").textContent = "▶ Play Full Surah";
    setQuranPlaybackStatus(`Playing Ayah ${ayahKey.replace(":", ", ")} only.`);

    try {
      await player.play();
    } catch {
      activeAudioMode = "idle";
      clearActiveAyah();
      $("#stopQuranAudioBtn").disabled = true;
      setQuranPlaybackStatus(
        "Ayah audio did not start. Use the audio player controls to try again.",
      );
      toast("Tap Listen again to play this Ayah.");
    }
  }

  if (hasQuranPage) {
    $("#loadSurahBtn").addEventListener("click", () => {
      loadSurah(Number($("#surahSelect").value));
    });

    $("#surahSelect").addEventListener("change", () => {
      loadSurah(Number($("#surahSelect").value));
    });

    $("#quranLanguage").addEventListener("change", () => {
      if (currentSurah) loadSurah(currentSurah.number);
    });

    setupQuranPlaybackUI();
    loadSurahCatalog();
  }

  // ------------------------------
  // 99 Names of Allah
  // ------------------------------
  function normaliseName(item, index) {
    return {
      number: item.number || item.id || index + 1,
      arabic: item.name || item.arabic || item.ar || "",
      transliteration:
        item.transliteration ||
        item.en?.transliteration ||
        item.english ||
        `Name ${index + 1}`,
      meaning:
        item.en?.meaning ||
        item.meaning ||
        item.translation ||
        item.en?.name ||
        "",
    };
  }

  async function loadNames() {
    $("#namesStatus").textContent = "Loading…";
    $("#namesGrid").replaceChildren(
      textNode("div", "Loading the 99 Names…", "empty-state"),
    );
    try {
      const result = await api(`${ALADHAN}/asmaAlHusna`);
      if (!$("#names")) return;
      const names = Array.isArray(result.data)
        ? result.data
        : result.data?.names || [];
      allNames = names.map(normaliseName);
      if (!allNames.length)
        throw new Error("The names service returned an empty list.");
      $("#namesStatus").textContent = `${allNames.length} names loaded`;
      renderNames();
    } catch (error) {
      if (!$("#names")) return;
      $("#namesStatus").textContent = "Unavailable";
      $("#namesGrid").replaceChildren(
        textNode(
          "div",
          `Names could not be loaded: ${error.message}. Refresh the page to retry.`,
          "empty-state",
        ),
      );
    }
  }

  function renderNames() {
    const query = $("#namesSearch").value.trim().toLowerCase();
    const host = $("#namesGrid");
    clear(host);
    const filtered = allNames.filter((item) =>
      `${item.number} ${item.arabic} ${item.transliteration} ${item.meaning}`
        .toLowerCase()
        .includes(query),
    );
    if (!filtered.length) {
      host.appendChild(
        textNode("div", "No matching names found.", "empty-state"),
      );
      return;
    }

    filtered.forEach((item) => {
      const card = document.createElement("article");
      card.className = "name-card";
      card.append(
        textNode("div", item.arabic, "name-arabic"),
        textNode(
          "div",
          `${item.number}. ${item.transliteration}`,
          "name-translit",
        ),
        textNode("div", item.meaning, "name-meaning"),
      );
      const button = textNode(
        "button",
        isFavorite("name", String(item.number)) ? "★ Saved" : "☆ Save",
      );
      button.className = "bookmark-button";
      button.type = "button";
      button.addEventListener("click", () =>
        toggleFavorite(
          {
            type: "name",
            id: String(item.number),
            title: item.transliteration,
            content: item.arabic,
            translation: item.meaning,
            source: "Asma al-Husna",
          },
          button,
        ),
      );
      card.appendChild(button);
      host.appendChild(card);
    });
  }

  if (hasNamesPage) {
    $("#namesSearch").addEventListener("input", renderNames);
    loadNames();
  }

  // ------------------------------
  // Daily Quranic duas
  // ------------------------------
  const duas = [
    {
      id: "dua-2-201",
      arabic:
        "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
      transliteration:
        "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina adhaban-nar.",
      meaning:
        "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
      source: "Quran 2:201",
    },
    {
      id: "dua-20-114",
      arabic: "رَبِّ زِدْنِي عِلْمًا",
      transliteration: "Rabbi zidni ilma.",
      meaning: "My Lord, increase me in knowledge.",
      source: "Quran 20:114",
    },
    {
      id: "dua-3-8",
      arabic:
        "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً إِنَّكَ أَنتَ الْوَهَّابُ",
      transliteration:
        "Rabbana la tuzigh qulubana bada idh hadaytana wa hab lana min ladunka rahmah.",
      meaning:
        "Our Lord, do not let our hearts deviate after You have guided us, and grant us mercy from Yourself.",
      source: "Quran 3:8",
    },
    {
      id: "dua-abu-dawud-1517",
      arabic:
        "أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ",
      transliteration:
        "Astaghfirullaha alladhi la ilaha illa Huwa, Al-Hayyul-Qayyumu wa atubu ilayh.",
      meaning:
        "I seek forgiveness from Allah, besides whom there is no deity, the Ever-Living, the Sustainer of all existence, and I repent to Him.",
      source: "Sunan Abi Dawud 1517",
    },

    {
      id: "dua-21-87",
      arabic:
        "لَا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ",
      transliteration: "La ilaha illa anta subhanaka inni kuntu minaz-zalimin.",
      meaning:
        "There is no deity except You. Glory be to You! I have certainly been among the wrongdoers.",
      source: "Quran 21:87",
    },
    {
      id: "dua-14-41",
      arabic:
        "رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ",
      transliteration:
        "Rabbana ighfir li wa liwalidayya wa lil-mu'minina yawma yaqumul-hisab.",
      meaning:
        "Our Lord, forgive me, my parents, and the believers on the Day the account is established.",
      source: "Quran 14:41",
    },
    {
      id: "dua-14-40",
      arabic:
        "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ",
      transliteration:
        "Rabbij'alni muqimas-salati wa min dhurriyyati, Rabbana wa taqabbal du'a.",
      meaning:
        "My Lord, make me one who establishes prayer, and also my descendants. Our Lord, accept my supplication.",
      source: "Quran 14:40",
    },
    {
      id: "dua-25-74",
      arabic:
        "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا",
      transliteration:
        "Rabbana hab lana min azwajina wa dhurriyyatina qurrata a'yunin waj'alna lil-muttaqina imama.",
      meaning:
        "Our Lord, grant us spouses and offspring who will be the comfort of our eyes, and make us examples for the righteous.",
      source: "Quran 25:74",
    },
    {
      id: "dua-23-118",
      arabic: "رَبِّ اغْفِرْ وَارْحَمْ وَأَنتَ خَيْرُ الرَّاحِمِينَ",
      transliteration: "Rabbi ighfir warham wa anta khayrur-rahimin.",
      meaning:
        "My Lord, forgive and have mercy, for You are the best of those who show mercy.",
      source: "Quran 23:118",
    },
  ];

  function renderDuas() {
    const host = $("#duaList");
    clear(host);
    duas.forEach((dua) => {
      const card = document.createElement("article");
      card.className = "dua-card daily-dua-card";
      card.append(
        textNode("div", dua.arabic, "arabic-text"),
        textNode("p", dua.transliteration, "dua-transliteration"),
        textNode("p", dua.meaning, "dua-translation"),
        textNode("small", dua.source, "dua-reference"),
      );
      const saveButton = textNode(
        "button",
        isFavorite("dua", dua.id) ? "★ Saved" : "☆ Save",
      );
      saveButton.type = "button";
      saveButton.className = "bookmark-button";
      saveButton.addEventListener("click", () =>
        toggleFavorite(
          {
            type: "dua",
            id: dua.id,
            title: dua.source,
            content: dua.arabic,
            translation: `${dua.transliteration}\n${dua.meaning}`,
            source: dua.source,
          },
          saveButton,
        ),
      );
      const copyButton = textNode("button", "Copy");
      copyButton.type = "button";
      copyButton.className = "bookmark-button";
      copyButton.addEventListener("click", () =>
        copyText(
          `${dua.arabic}\n${dua.transliteration}\n${dua.meaning}\n${dua.source}`,
        ),
      );
      const actions = document.createElement("div");
      actions.className = "dua-actions";
      actions.append(saveButton, copyButton);
      card.append(actions);
      host.appendChild(card);
    });
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied to clipboard.");
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        toast("Copied to clipboard.");
      } catch {
        toast("Copy is unavailable in this browser.");
      }
      area.remove();
    }
  }

  // ------------------------------
  // Azkar transcribed from the user's supplied images, grouped as requested.
  // ------------------------------
  const azkarRoutines = {
    morning: [
      {
        id: "morning-1",
        title: "Ayat al-Kursi",
        arabic:
          "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
        meaning:
          "Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence…",
        detail: "Read once · Quran 2:255",
        source: "Quran 2:255",
      },
      {
        id: "morning-2",
        title: "Surah Al-Ikhlas, Al-Falaq and An-Nas",
        arabic:
          "قُلْ هُوَ اللَّهُ أَحَدٌ ۞ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۞ قُلْ أَعُوذُ بِرَبِّ النَّاسِ",
        meaning: "Recite each of these three short Surahs three times.",
        detail: "Read each three times · Sunan Abi Dawud 5082",
        source: "Sunan Abi Dawud 5082",
      },
      {
        id: "morning-3",
        title: "Bismillahilladhi la yadurru…",
        arabic:
          "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
        meaning:
          "In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing.",
        detail: "Read three times · Sunan Abi Dawud 5088",
        source: "Sunan Abi Dawud 5088",
      },
      {
        id: "morning-protection-from-harm",
        title: "Seeking Protection from Harm",
        titleUr: "نقصان سے حفاظت کی دعا",
        purpose: "When you fear harm from others, say:",
        purposeUr: "جب دوسروں سے نقصان پہنچنے کا خوف ہو تو یہ دعا پڑھیں۔",
        arabic:
          "اللَّهُمَّ إِنَّا نَجْعَلُكَ فِي نُحُورِهِمْ وَنَعُوذُ بِكَ مِنْ شُرُورِهِمْ",
        meaning:
          "O Allah, we place You before them, and we seek refuge in You from their evil.",
        meaningUr:
          "اے اللہ! ہم تجھے ان کے مقابلے میں رکھتے ہیں اور ان کے شر سے تیری پناہ مانگتے ہیں۔",
        detail: "Sunan Abi Dawud 1537",
        source: "Sunan Abi Dawud 1537",
      },
      {
        id: "morning-dua-yunus",
        title: "Dua of Prophet Yunus for Helplessness",
        titleUr: "بے بسی کے وقت حضرت یونسؑ کی دعا",
        purpose:
          "When you feel trapped and helpless, remember the dua of Prophet Yunus:",
        purposeUr:
          "جب آپ خود کو گھرا ہوا اور بے بس محسوس کریں تو حضرت یونسؑ کی یہ دعا پڑھیں۔",
        arabic:
          "لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ",
        meaning:
          "None is worthy of worship but You. Glory be to You! I have indeed been of the wrongdoers.",
        meaningUr:
          "تیرے سوا کوئی معبود نہیں، تو پاک ہے؛ بے شک میں ہی ظالموں میں سے تھا۔",
        detail: "Quran 21:87 · Dua of Yunus",
        source: "Quran 21:87",
      },
    ],
    evening: [
      {
        id: "evening-1",
        title: "Ayat al-Kursi",
        arabic:
          "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
        meaning:
          "Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence…",
        detail: "Read once · Quran 2:255",
        source: "Quran 2:255",
      },
      {
        id: "evening-2",
        title: "Surah Al-Ikhlas, Al-Falaq and An-Nas",
        arabic:
          "قُلْ هُوَ اللَّهُ أَحَدٌ ۞ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۞ قُلْ أَعُوذُ بِرَبِّ النَّاسِ",
        meaning: "Recite each of these three short Surahs three times.",
        detail: "Read each three times · Sunan Abi Dawud 5082",
        source: "Sunan Abi Dawud 5082",
      },
      {
        id: "evening-3",
        title: "Bismillahilladhi la yadurru…",
        arabic:
          "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
        meaning:
          "In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing.",
        detail: "Read three times · Sunan Abi Dawud 5088",
        source: "Sunan Abi Dawud 5088",
      },
      {
        id: "evening-100th-kalimah",
        title: "The Majestic 100th Kalimah",
        arabic:
          "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
        meaning:
          "There is no deity except Allah alone, with no partner. To Him belongs dominion and praise, and He is powerful over everything.",
        detail: "Repeat 100 times",
        source: "Source not shown",
      },
      {
        id: "evening-kaaba-visit",
        title: "Dua to visit the Kaaba",
        arabic: "اللَّهُمَّ ارْزُقْنِي زِيَارَةَ بَيْتِكَ الْحَرَامِ",
        meaning: "O Allah, grant me the opportunity to visit Your Sacred House.",
        detail: "Allahumma-rzuqni ziyarata baitika al-haram",
        source: "Source not shown",
      },
      {
        id: "evening-entrusting-affairs",
        title: "Entrusting Your Affairs to Allah",
        titleUr: "اپنے معاملات اللہ کے سپرد کرنا",
        purpose: "When entrusting your affairs to Allah, say:",
        purposeUr: "جب اپنا معاملہ اللہ کے سپرد کریں تو یہ کہیں۔",
        arabic: "وَأُفَوِّضُ أَمْرِي إِلَى اللَّهِ",
        meaning: "And I entrust my affair to Allah.",
        meaningUr: "اور میں اپنا معاملہ اللہ کے سپرد کرتا ہوں۔",
        detail: "Quran 40:44",
        source: "Quran 40:44",
      },
      {
        id: "evening-refuge-severe-hardship",
        title: "Seeking Refuge from Severe Hardship",
        titleUr: "شدید مصیبت سے پناہ مانگنا",
        purpose: "When seeking protection from severe hardship, say:",
        purposeUr: "شدید مصیبت سے حفاظت طلب کرتے وقت یہ دعا پڑھیں۔",
        arabic:
          "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ جَهْدِ الْبَلَاءِ",
        meaning:
          "O Allah, I seek refuge in You from the hardship of trial.",
        meaningUr: "اے اللہ! میں سخت مصیبت کی آزمائش سے تیری پناہ مانگتا ہوں۔",
        detail: "Sahih al-Bukhari 6347",
        source: "Sahih al-Bukhari 6347",
      },
    ],
    daily: [
      {
        id: "daily-noor-in-qabri",
        title: "Dua for light in the grave",
        arabic: "اللَّهُمَّ اجْعَلْ نُورًا فِي قَبْرِي",
        meaning: "O Allah, place light in my grave.",
        detail: "Allahumma-j'al nuran fi qabri",
        source: "Source not shown",
      },
      {
        id: "daily-istighfar-1517",
        title: "Seeking forgiveness",
        arabic:
          "أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ وَأَتُوبُ إِلَيْهِ",
        meaning:
          "I seek forgiveness from Allah, none has the right to be worshipped except Him, the Ever-Living, the Sustainer, and I repent to Him.",
        detail: "Sunan Abi Dawud 1517",
        source: "Sunan Abi Dawud 1517",
      },
      {
        id: "daily-trust-and-reassurance",
        title: "Trust and Reassurance",
        titleUr: "بھروسا اور اطمینان",
        purpose: "When you feel sad or overwhelmed, say:",
        purposeUr: "جب آپ اداس یا دل گرفتہ ہوں تو یہ ذکر پڑھیں۔",
        arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
        meaning: "Allah is enough for us, and He is the best Protector.",
        meaningUr: "اللہ ہمارے لیے کافی ہے، اور وہ بہترین کارساز ہے۔",
        detail: "Quran 3:173",
        source: "Quran 3:173",
      },
      {
        id: "daily-words-at-calamity",
        title: "Words to Say at a Calamity",
        titleUr: "مصیبت کے وقت کے کلمات",
        purpose: "When a calamity strikes you, say:",
        purposeUr: "جب آپ پر کوئی مصیبت آئے تو یہ کہیں۔",
        arabic:
          "إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ",
        meaning: "We belong to Allah, and to Him we will return.",
        meaningUr:
          "بے شک ہم اللہ ہی کے ہیں اور بے شک ہم اسی کی طرف لوٹنے والے ہیں۔",
        detail: "Quran 2:156",
        source: "Quran 2:156",
      },
      {
        id: "daily-ease-in-difficult-tasks",
        title: "Ease in Difficult Tasks",
        titleUr: "مشکل کاموں میں آسانی",
        purpose: "When facing a difficult task, say:",
        purposeUr: "جب کسی مشکل کام کا سامنا ہو تو یہ دعا پڑھیں۔",
        arabic: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي",
        meaning: "My Lord, expand for me my chest and make easy for me my task.",
        meaningUr: "اے میرے رب! میرا سینہ کھول دے اور میرا کام آسان فرما۔",
        detail: "Quran 20:25–26",
        source: "Quran 20:25–26",
      },
      {
        id: "daily-relief-from-debt",
        title: "Seeking Relief from Debt",
        titleUr: "قرض سے نجات کی دعا",
        purpose: "When struggling with debt, say:",
        purposeUr: "جب قرض کے بوجھ میں ہوں تو یہ دعا پڑھیں۔",
        arabic:
          "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ",
        meaning:
          "O Allah, suffice me with what You have made lawful over what You have forbidden, and make me independent of others by Your grace.",
        meaningUr:
          "اے اللہ! اپنے حلال کے ذریعے مجھے اپنے حرام سے کافی فرما، اور اپنے فضل سے مجھے اپنے سوا ہر ایک سے بے نیاز کر دے۔",
        detail: "Jami at-Tirmidhi 3563 · Hasan",
        source: "Jami at-Tirmidhi 3563",
      },
      {
        id: "daily-reliance-when-worried",
        title: "Reliance When Afraid or Worried",
        titleUr: "خوف یا پریشانی کے وقت توکل",
        purpose: "When you feel afraid or worried, say:",
        purposeUr: "جب آپ خوف زدہ یا پریشان ہوں تو یہ دعا پڑھیں۔",
        arabic:
          "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ",
        meaning:
          "Allah is sufficient for me; none has the right to be worshipped but Him. In Him I place my trust, and He is Lord of the Mighty Throne.",
        meaningUr:
          "میرے لیے اللہ کافی ہے، اس کے سوا کوئی معبودِ برحق نہیں۔ میں نے اسی پر بھروسا کیا، اور وہ عرشِ عظیم کا رب ہے۔",
        detail: "Quran 9:129",
        source: "Quran 9:129",
      },
      {
        id: "daily-dua-for-the-sick",
        title: "Dua for Someone Who Is Sick",
        titleUr: "بیمار کے لیے دعا",
        purpose: "When someone is sick, say:",
        purposeUr: "جب کوئی بیمار ہو تو یہ دعا پڑھیں۔",
        arabic:
          "اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَأْسَ اشْفِ أَنْتَ الشَّافِي لَا شِفَاءَ إِلَّا شِفَاؤُكَ شِفَاءً لَا يُغَادِرُ سَقَمًا",
        meaning:
          "O Allah, Lord of mankind, remove the harm. Heal, for You are the Healer; there is no healing except Your healing, a healing that leaves no sickness.",
        meaningUr:
          "اے لوگوں کے رب! تکلیف دور فرما۔ شفا عطا فرما، تو ہی شفا دینے والا ہے؛ تیری شفا کے سوا کوئی شفا نہیں، ایسی شفا جو بیماری باقی نہ چھوڑے۔",
        detail: "Sahih al-Bukhari 5743",
        source: "Sahih al-Bukhari 5743",
      },
      {
        id: "daily-good-in-both-lives",
        title: "Seeking Good in Both Lives",
        titleUr: "دنیا اور آخرت کی بھلائی",
        purpose: "And in every situation of life, say:",
        purposeUr: "زندگی کے ہر حال میں یہ دعا پڑھیں۔",
        arabic:
          "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
        meaning:
          "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
        meaningUr:
          "اے ہمارے رب! ہمیں دنیا میں بھلائی عطا فرما، آخرت میں بھی بھلائی عطا فرما، اور ہمیں آگ کے عذاب سے بچا۔",
        detail: "Quran 2:201",
        source: "Quran 2:201",
      },
    ],
  };
  function currentAzkarKey() {
    return `${localDateKey()}:${activeAzkarTab}`;
  }

  function renderAzkarChecklist() {
    const host = $("#azkarChecklist");
    clear(host);
    const checked = new Set(state.azkarChecks[currentAzkarKey()] || []);

    azkarRoutines[activeAzkarTab].forEach((item) => {
      const row = document.createElement("div");
      row.className = "azkar-row azkar-entry";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked.has(item.id);
      input.setAttribute("aria-label", `Mark ${item.title} completed`);
      input.addEventListener("change", () => {
        const key = currentAzkarKey();
        const values = new Set(state.azkarChecks[key] || []);
        if (input.checked) values.add(item.id);
        else values.delete(item.id);
        state.azkarChecks[key] = [...values];
        save();
        updateAzkarProgress();
      });

      const copy = document.createElement("div");
      copy.className = "azkar-entry-copy";
      copy.appendChild(textNode("strong", item.title));
      if (item.titleUr) {
        const titleUr = textNode("span", item.titleUr, "azkar-title-ur");
        titleUr.setAttribute("lang", "ur");
        titleUr.setAttribute("dir", "rtl");
        copy.appendChild(titleUr);
      }

      const arabic = textNode("p", item.arabic, "azkar-arabic");
      arabic.setAttribute("lang", "ar");
      arabic.setAttribute("dir", "rtl");
      copy.appendChild(arabic);

      if (item.purpose) {
        copy.appendChild(textNode("p", item.purpose, "azkar-purpose"));
        const purposeUr = textNode(
          "p",
          item.purposeUr,
          "azkar-purpose-ur",
        );
        purposeUr.setAttribute("lang", "ur");
        purposeUr.setAttribute("dir", "rtl");
        copy.appendChild(purposeUr);
      }

      copy.appendChild(textNode("p", item.meaning, "azkar-meaning"));
      if (item.meaningUr) {
        const meaningUr = textNode(
          "p",
          item.meaningUr,
          "azkar-meaning azkar-meaning-ur",
        );
        meaningUr.setAttribute("lang", "ur");
        meaningUr.setAttribute("dir", "rtl");
        copy.appendChild(meaningUr);
      }
      copy.appendChild(textNode("small", item.detail));

      const saveButton = textNode(
        "button",
        isFavorite("azkar", item.id) ? "★" : "☆",
      );
      saveButton.type = "button";
      saveButton.className = "azkar-save";
      saveButton.setAttribute(
        "aria-label",
        isFavorite("azkar", item.id) ? "Remove azkar bookmark" : "Save azkar",
      );
      saveButton.addEventListener("click", () =>
        toggleFavorite(
          {
            type: "azkar",
            id: item.id,
            title: item.title,
            content: item.arabic,
            translation: [
              item.purpose,
              item.purposeUr,
              item.meaning,
              item.meaningUr,
            ]
              .filter(Boolean)
              .join("\n"),
            source: item.source,
          },
          saveButton,
        ),
      );

      row.append(input, copy, saveButton);
      host.appendChild(row);
    });

    updateAzkarProgress();
  }
  function updateAzkarProgress() {
    const key = currentAzkarKey();
    const items = azkarRoutines[activeAzkarTab];
    const itemIds = new Set(items.map((item) => item.id));
    const total = items.length;
    const count = new Set(
      (state.azkarChecks[key] || []).filter((id) => itemIds.has(id)),
    ).size;
    const percent = Math.round((count / total) * 100);
    $("#azkarProgress").style.width = `${percent}%`;
    $("#azkarProgress").parentElement.setAttribute(
      "aria-valuenow",
      String(percent),
    );
    $("#azkarProgressText").textContent = `${count} of ${total} completed`;
    $("#azkarProgressPercent").textContent = `${percent}%`;
  }

  if (hasAzkarPage) {
    $$("[data-azkar-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        activeAzkarTab = button.dataset.azkarTab;
        $$("[data-azkar-tab]").forEach((item) => {
          const isActive = item === button;
          item.classList.toggle("active", isActive);
          item.setAttribute("aria-pressed", String(isActive));
        });
        renderAzkarChecklist();
      });
    });

    renderDuas();
    renderAzkarChecklist();
  }

  // ------------------------------
  // Favorites and bookmarks
  // ------------------------------
  function isFavorite(type, id) {
    return state.favorites.some(
      (item) => item.type === type && String(item.id) === String(id),
    );
  }

  function toggleFavorite(item, button = null) {
    const index = state.favorites.findIndex(
      (saved) =>
        saved.type === item.type && String(saved.id) === String(item.id),
    );
    const removed = index >= 0;
    if (removed) {
      state.favorites.splice(index, 1);
      toast("Removed from saved items.");
    } else {
      state.favorites.unshift(item);
      toast("Added to saved items.");
    }
    if (button) {
      button.textContent = removed ? "☆ Save" : "★ Saved";
      if (button.classList.contains("azkar-save")) {
        button.setAttribute(
          "aria-label",
          removed ? "Save azkar" : "Remove azkar bookmark",
        );
      }
    }
    save();
    if (hasSavedPage) renderBookmarks();
  }

  function renderBookmarks() {
    const host = $("#bookmarksList");
    if (!host) return;
    clear(host);
    if (!state.favorites.length) {
      host.appendChild(
        textNode(
          "div",
          "Save an Ayah, Name or Dua to see it here.",
          "empty-state",
        ),
      );
      return;
    }

    state.favorites.forEach((item) => {
      const card = document.createElement("article");
      card.className = "bookmark-entry";
      card.append(
        textNode(
          "strong",
          `${item.title || item.type} · ${item.source || item.type}`,
        ),
        textNode("p", item.content || ""),
        textNode("p", item.translation || ""),
      );
      const remove = textNode("button", "Remove from saved");
      remove.type = "button";
      remove.addEventListener("click", () => {
        state.favorites = state.favorites.filter(
          (saved) =>
            !(saved.type === item.type && String(saved.id) === String(item.id)),
        );
        save();
        if (hasSavedPage) renderBookmarks();
        toast("Bookmark removed.");
      });
      card.appendChild(remove);
      host.appendChild(card);
    });
  }

  if (hasSavedPage) renderBookmarks();

  // ------------------------------
  // Hijri date shown in the hero date card only.
  // The separate Hijri Calendar feature has been removed.
  // ------------------------------
  async function loadHijriToday() {
    try {
      const result = await api(`${ALADHAN}/gToH/${apiDate()}`);
      const hijriDate = $("#hijriDate");
      if (!hijriDate) return;
      const h = result.data.hijri;
      hijriDate.textContent = `${h.day} ${h.month.en} ${h.year} AH`;
    } catch {
      const hijriDate = $("#hijriDate");
      if (hijriDate) hijriDate.textContent = "Unavailable";
    }
  }

  // ------------------------------
  // Digital Tasbeeh Counter
  // ------------------------------
  const DEFAULT_ZIKRS = [
    "SubhanAllah",
    "Alhamdulillah",
    "Allahu Akbar",
    "Astaghfirullah",
    "La ilaha illAllah",
    "Salawat",
  ];

  function renderTasbeehOptions() {
    const select = $("#tasbeehZikrSelect");
    const selected = state.tasbeeh.selected;
    const options = [...DEFAULT_ZIKRS, ...state.tasbeeh.customZikrs];

    clear(select);
    options.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent =
        name === "Salawat" ? "Allahumma salli ala Muhammad" : name;
      select.appendChild(option);
    });

    if (!options.includes(selected)) state.tasbeeh.selected = DEFAULT_ZIKRS[0];
    select.value = state.tasbeeh.selected;
  }

  function renderTasbeeh() {
    const { count, target, selected } = state.tasbeeh;
    const percent = Math.min(100, Math.round((count / target) * 100));

    $("#tasbeehCount").textContent = count.toLocaleString();
    $("#tasbeehCurrentLabel").textContent =
      selected === "Salawat" ? "Allahumma salli ala Muhammad" : selected;
    $("#tasbeehGoalText").textContent =
      `${count.toLocaleString()} of ${target.toLocaleString()} completed`;
    $("#tasbeehProgress").style.width = `${percent}%`;
    $("#tasbeehProgress").parentElement.setAttribute(
      "aria-valuenow",
      String(percent),
    );
    $("#tasbeehRing").style.setProperty("--tasbeeh-progress", `${percent}%`);
    $("#tasbeehRing").classList.toggle("goal-reached", count >= target);
    $("#tasbeehSaveStatus").textContent = "Saved on this device";

    const targetSelect = $("#tasbeehTargetSelect");
    const preset = ["33", "100", "300"].includes(String(target))
      ? String(target)
      : "custom";
    targetSelect.value = preset;
    $("#tasbeehCustomTarget").hidden = preset !== "custom";
    if (preset === "custom") $("#tasbeehCustomTarget").value = target;

    $("#tasbeehUndo").disabled = count <= 0;
  }

  function saveTasbeeh() {
    save();
    renderTasbeeh();
  }

  if (hasTasbeehPage) {
    $("#tasbeehZikrSelect").addEventListener("change", (event) => {
      state.tasbeeh.selected = event.target.value;
      saveTasbeeh();
      toast("Dhikr selected.");
    });

    $("#tasbeehCountBtn").addEventListener("click", () => {
      state.tasbeeh.count += 1;
      saveTasbeeh();

      if (state.tasbeeh.count === state.tasbeeh.target) {
        toast("Alhamdulillah! Your tasbeeh target is complete.");
        if (navigator.vibrate) navigator.vibrate(120);
      } else if (state.tasbeeh.count > 0 && state.tasbeeh.count % 33 === 0) {
        toast(`${state.tasbeeh.count} counts completed. Alhamdulillah!`);
        if (navigator.vibrate) navigator.vibrate(45);
      }
    });

    $("#tasbeehUndo").addEventListener("click", () => {
      if (state.tasbeeh.count <= 0) return;
      state.tasbeeh.count -= 1;
      saveTasbeeh();
    });

    $("#tasbeehReset").addEventListener("click", () => {
      if (state.tasbeeh.count === 0) {
        toast("The counter is already at zero.");
        return;
      }
      state.tasbeeh.count = 0;
      saveTasbeeh();
      toast("Tasbeeh counter reset.");
    });

    $("#tasbeehTargetSelect").addEventListener("change", (event) => {
      const custom = event.target.value === "custom";
      $("#tasbeehCustomTarget").hidden = !custom;
      if (custom) $("#tasbeehCustomTarget").focus();
      else {
        state.tasbeeh.target = Number(event.target.value);
        saveTasbeeh();
      }
    });

    $("#tasbeehSaveTarget").addEventListener("click", () => {
      const mode = $("#tasbeehTargetSelect").value;
      const target =
        mode === "custom"
          ? Number($("#tasbeehCustomTarget").value)
          : Number(mode);

      if (!Number.isInteger(target) || target < 1 || target > 99999) {
        toast("Enter a target between 1 and 99,999.");
        return;
      }

      state.tasbeeh.target = target;
      saveTasbeeh();
      toast(`Tasbeeh target set to ${target}.`);
    });

    $("#addCustomZikr").addEventListener("click", () => {
      const input = $("#customZikrName");
      const name = input.value.trim();

      if (!name) {
        toast("Enter a dhikr name first.");
        input.focus();
        return;
      }

      const existing = [...DEFAULT_ZIKRS, ...state.tasbeeh.customZikrs];
      if (existing.some((item) => item.toLowerCase() === name.toLowerCase())) {
        toast("This dhikr is already in your list.");
        return;
      }

      state.tasbeeh.customZikrs.push(name);
      state.tasbeeh.selected = name;
      input.value = "";
      renderTasbeehOptions();
      saveTasbeeh();
      toast("Custom dhikr added.");
    });

    $("#customZikrName").addEventListener("keydown", (event) => {
      if (event.key === "Enter") $("#addCustomZikr").click();
    });

    renderTasbeehOptions();
    renderTasbeeh();
  }

  updateGregorianDate();
  if (isHomePage) loadHijriToday();
  if (hasPrayerSchedule) loadPrayerTimes();

  if (isHomePage) {
    visibilityHandler = () => {
      if (!document.hidden) {
        updateGregorianDate();
        loadHijriToday();
      }
    };
    document.addEventListener("visibilitychange", visibilityHandler);
  }


/* ==========================================
   MUSLIM DAILY - FOOTER CONTACT UPGRADE
========================================== */

  // Use guardian-approved public contact details.
  const PUBLIC_CONTACTS = {
    whatsappNumber: "", // Country code ke saath, digits only
    whatsappDisplay: "", // Example: +92 XXX XXXXXXX
    emailAddress: "shahzaibtariq753@gmail.com", // Public contact email
  };

  function activateContact(type, href, display, label, openNewTab = false) {
    const card = document.querySelector(
      `.footer-contact-item[data-contact-type="${type}"]`,
    );

    if (!card || !href || !display) return;

    // Convert the existing div into a clickable anchor.
    const link = document.createElement("a");
    link.className = "footer-contact-link";
    link.href = href;
    link.setAttribute("aria-label", `${label}: ${display}`);

    if (openNewTab) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }

    // Preserve the existing icon and text layout.
    while (card.firstChild) {
      link.appendChild(card.firstChild);
    }

    const copy = link.querySelector(".footer-contact-copy small");

    if (copy) {
      copy.textContent = display;
    }

    link.removeAttribute("aria-disabled");
    link.removeAttribute("title");

    const arrow = document.createElement("span");
    arrow.className = "footer-link-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";

    link.appendChild(arrow);
    card.replaceWith(link);
  }

  function setupFooterContacts() {
    // WhatsApp
    const number = PUBLIC_CONTACTS.whatsappNumber.replace(/\D/g, "");

    if (/^[1-9]\d{7,14}$/.test(number)) {
      activateContact(
        "whatsapp",
        `https://wa.me/${number}`,
        PUBLIC_CONTACTS.whatsappDisplay || `+${number}`,
        "WhatsApp",
        true,
      );
    }

    // Email
    const email = PUBLIC_CONTACTS.emailAddress.trim();

    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      activateContact("email", `mailto:${email}`, email, "Email");
    }

    // Remove the old footer privacy note.
    document.querySelector(".footer-privacy-note")?.remove();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupFooterContacts);
  } else {
    setupFooterContacts();
  }

  return () => {
    isActive = false;
    prayerRequestId += 1;
    if (countdownTimer) clearInterval(countdownTimer);
    if (toastTimer) clearTimeout(toastTimer);
    stopAlarmPlayback();
    clearTimeout(alarmSnoozeTimer);
    pendingAlarms = [];
    activeAlarm = null;
    if (visibilityHandler) {
      document.removeEventListener("visibilitychange", visibilityHandler);
    }
    if (qiblaCleanup) qiblaCleanup();
    if (hasQuranPage) {
      surahRequestId += 1;
      stopQuranAudio();
      quranPlayer = null;
    }
    if (alarmAudioContext && alarmAudioContext.state !== "closed") {
      alarmAudioContext.close().catch((error) => {
        console.warn("Could not close prayer alarm audio:", error);
      });
    }
    if (prayerAlarmDatabase) {
      prayerAlarmDatabase.close();
      prayerAlarmDatabase = null;
    }
  };
}
