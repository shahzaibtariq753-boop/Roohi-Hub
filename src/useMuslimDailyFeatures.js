import { useEffect } from 'react';

export function useMuslimDailyFeatures() {
  useEffect(() => initializeMuslimDailyFeatures(), []);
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

  const STORAGE_KEY = "muslimDaily.selected.v1";
  const ALADHAN = "https://api.aladhan.com/v1";
  const QURAN = "https://api.alquran.cloud/v1";
  const QURAN_AUDIO = "https://cdn.islamic.network/quran/audio/128/ar.alafasy";
  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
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

  let toastTimer = null;
  let prayerData = null;
  let locationData = null; // Coordinates are deliberately not persisted.
  let nextPrayerTarget = null;
  let countdownTimer = null;
  let allNames = [];
  let activeAzkarTab = "morning";
  let currentSurah = null;
  let surahRequestId = 0;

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
    $("#themeToggle").setAttribute(
      "aria-label",
      state.theme === "light"
        ? "Switch to dark theme"
        : "Switch to light theme",
    );
  }

  $("#themeToggle").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    applyTheme();
    save();
  });
  applyTheme();

  const nav = $("#mainNav");
  const menuToggle = $("#menuToggle");
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  $$(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      $$(".nav-link").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
      nav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const active = $$(".nav-link").find(
            (link) => link.hash === `#${entry.target.id}`,
          );
          if (!active) return;
          $$(".nav-link").forEach((item) => item.classList.remove("active"));
          active.classList.add("active");
        });
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );

    [
      "home",
      "prayer",
      "qibla",
      "quran",
      "names",
      "azkar",
      "tasbeeh",
      "bookmarks",
    ].forEach((id) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  function updateGregorianDate() {
    $("#gregorianDate").textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date());
    $("#year").textContent = new Date().getFullYear();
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
  function buildPrayerUrl() {
    const method = $("#methodSelect").value;
    const school = $("#schoolSelect").value;
    const params = new URLSearchParams({ method, school });
    const date = apiDate();

    if (locationData) {
      params.set("latitude", locationData.latitude);
      params.set("longitude", locationData.longitude);
      return `${ALADHAN}/timings/${date}?${params.toString()}`;
    }

    const city = $("#cityInput").value.trim();
    const country = $("#countryInput").value.trim();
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

  function renderCountdown() {
    if (!nextPrayerTarget) return;
    const difference = Math.max(
      0,
      nextPrayerTarget.target.getTime() - Date.now(),
    );
    const hours = Math.floor(difference / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const seconds = Math.floor((difference % 60000) / 1000);
    $("#nextPrayerCountdown").textContent =
      `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

    if (difference === 0 && prayerData) {
      loadPrayerTimes();
    }
  }

  function renderPrayerTimes(data) {
    const host = $("#prayerTimesGrid");
    clear(host);
    const timeZone = data.meta?.timezone;
    const names = [...PRAYERS, "Sunrise"];

    names.forEach((name) => {
      const card = document.createElement("div");
      card.className = "time-item";
      card.dataset.prayerTime = name;
      card.append(
        textNode("small", name),
        textNode("strong", cleanTime(data.timings[name]) || "—"),
      );
      host.appendChild(card);
    });

    nextPrayerTarget = findNextPrayer(data.timings, timeZone);
    if (nextPrayerTarget) {
      $("#nextPrayerLabel").textContent =
        `Next prayer: ${nextPrayerTarget.name}${nextPrayerTarget.tomorrow ? " (tomorrow)" : ""}`;
      $$(".time-item").forEach((item) => {
        item.classList.toggle(
          "active",
          item.dataset.prayerTime === nextPrayerTarget.name,
        );
      });
      renderCountdown();
      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = setInterval(renderCountdown, 1000);
    } else {
      $("#nextPrayerLabel").textContent = "Next prayer: unavailable";
      $("#nextPrayerCountdown").textContent = "--:--:--";
    }
  }

  async function loadPrayerTimes() {
    const status = $("#prayerStatus");
    status.textContent = "Loading…";
    try {
      const result = await api(buildPrayerUrl());
      prayerData = result.data;
      renderPrayerTimes(prayerData);

      const locationLabel = locationData
        ? "Your current device location"
        : `${$("#cityInput").value.trim()}, ${$("#countryInput").value.trim()}`;
      $("#prayerLocationLabel").textContent =
        `${locationLabel} · ${prayerData.meta?.timezone || "time zone unavailable"}`;
      status.textContent = "Updated";

      if (prayerData.date?.hijri) {
        const h = prayerData.date.hijri;
        $("#hijriDate").textContent = `${h.day} ${h.month.en} ${h.year} AH`;
      }
    } catch (error) {
      status.textContent = "Could not load";
      $("#prayerTimesGrid").replaceChildren(
        textNode(
          "div",
          `${error.message} Please check the location and try again.`,
          "empty-state",
        ),
      );
      $("#nextPrayerLabel").textContent = "Next prayer: —";
      $("#nextPrayerCountdown").textContent = "--:--:--";
      toast(error.message || "Prayer times could not be loaded.");
    }
  }

  $("#searchCityBtn").addEventListener("click", () => {
    locationData = null;
    loadPrayerTimes();
  });

  ["cityInput", "countryInput"].forEach((id) => {
    $(`#${id}`).addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        locationData = null;
        loadPrayerTimes();
      }
    });
  });

  $("#useLocationBtn").addEventListener("click", async () => {
    $("#prayerStatus").textContent = "Finding location…";
    try {
      locationData = await getPosition();
      await loadPrayerTimes();
    } catch (error) {
      $("#prayerStatus").textContent = "Location unavailable";
      toast(error.message);
    }
  });

  ["methodSelect", "schoolSelect"].forEach((id) => {
    $(`#${id}`).addEventListener("change", () => loadPrayerTimes());
  });

  /* ==========================================
   MUSLIM DAILY
   QIBLA NAVIGATOR - UPDATED JAVASCRIPT
   City + Country + Live Rotating Compass
========================================== */

  (() => {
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
      console.error("Qibla Navigator: Required HTML elements are missing.");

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

    window.addEventListener("orientationchange", () => {
      if (phoneHeading !== null) {
        updateCompass();
      }
    });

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
  })();

  // ------------------------------
  // Digital Quran — full Surah + individual Ayah playback
  // Full Surah audio: one continuous file from Al Quran Cloud CDN.
  // Individual Ayah audio: existing ayah-by-ayah CDN endpoint.
  // ------------------------------
  const SURAH_AUDIO =
    "https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy";

  let activeAudioMode = "idle"; // idle | surah | ayah
  let activeAyahButton = null;

  function translationEdition() {
    return $("#quranLanguage").value === "ur" ? "ur.jalandhry" : "en.sahih";
  }

  function setupQuranPlaybackUI() {
    const player = $("#quranAudio");
    if (!player) return;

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
    const player = $("#quranAudio");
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
      $("#quranAyahs").replaceChildren(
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
      const names = Array.isArray(result.data)
        ? result.data
        : result.data?.names || [];
      allNames = names.map(normaliseName);
      if (!allNames.length)
        throw new Error("The names service returned an empty list.");
      $("#namesStatus").textContent = `${allNames.length} names loaded`;
      renderNames();
    } catch (error) {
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

  $("#namesSearch").addEventListener("input", renderNames);
  loadNames();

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
      card.className = "dua-card";
      card.append(
        textNode("div", dua.arabic, "arabic-text"),
        textNode("p", dua.transliteration),
        textNode("p", dua.meaning),
        textNode("small", dua.source),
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
      card.append(saveButton, copyButton);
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
  // Morning and evening azkar checklist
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
      copy.append(
        textNode("strong", item.title),
        textNode("p", item.arabic, "azkar-arabic"),
        textNode("p", item.meaning, "azkar-meaning"),
        textNode("small", item.detail),
      );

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
            translation: item.meaning,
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
    const total = azkarRoutines[activeAzkarTab].length;
    const count = (state.azkarChecks[key] || []).length;
    const percent = Math.round((count / total) * 100);
    $("#azkarProgress").style.width = `${percent}%`;
    $("#azkarProgressText").textContent = `${count} of ${total} completed`;
    $("#azkarProgressPercent").textContent = `${percent}%`;
  }

  $$("[data-azkar-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activeAzkarTab = button.dataset.azkarTab;
      $$("[data-azkar-tab]").forEach((item) =>
        item.classList.toggle("active", item === button),
      );
      renderAzkarChecklist();
    });
  });

  renderDuas();
  renderAzkarChecklist();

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
    if (button) button.textContent = removed ? "☆ Save" : "★ Saved";
    save();
    renderBookmarks();
  }

  function renderBookmarks() {
    const host = $("#bookmarksList");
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
        renderBookmarks();
        toast("Bookmark removed.");
      });
      card.appendChild(remove);
      host.appendChild(card);
    });
  }

  renderBookmarks();

  // ------------------------------
  // Hijri date shown in the hero date card only.
  // The separate Hijri Calendar feature has been removed.
  // ------------------------------
  async function loadHijriToday() {
    try {
      const result = await api(`${ALADHAN}/gToH/${apiDate()}`);
      const h = result.data.hijri;
      $("#hijriDate").textContent = `${h.day} ${h.month.en} ${h.year} AH`;
    } catch {
      $("#hijriDate").textContent = "Unavailable";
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

  updateGregorianDate();
  loadHijriToday();
  loadPrayerTimes();

  // Keep the displayed date fresh if the page stays open over midnight.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      updateGregorianDate();
      loadHijriToday();
    }
  });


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
    if (countdownTimer) clearInterval(countdownTimer);
    if (toastTimer) clearTimeout(toastTimer);
  };
}
