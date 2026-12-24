const VISITOR_KEY = "roohi.analytics.visitor.v1";
const SESSION_KEY = "roohi.analytics.session.v1";

function randomId() {
  return globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getVisitorId() {
  let value = localStorage.getItem(VISITOR_KEY);
  if (!value) {
    value = randomId();
    localStorage.setItem(VISITOR_KEY, value);
  }
  return value;
}

function getSessionId() {
  let value = sessionStorage.getItem(SESSION_KEY);
  if (!value) {
    value = randomId();
    sessionStorage.setItem(SESSION_KEY, value);
  }
  return value;
}

function platform() {
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/windows/.test(ua)) return "windows";
  if (/mac os/.test(ua)) return "macos";
  if (/cros/.test(ua)) return "chromeos";
  if (/linux/.test(ua)) return "linux";
  return "unknown";
}

function deviceCategory() {
  const ua = navigator.userAgent.toLowerCase();
  if (/mobile|iphone|android/.test(ua) && !/tablet|ipad/.test(ua)) return "mobile";
  if (/tablet|ipad/.test(ua)) return "tablet";
  return "desktop";
}

function browser() {
  const ua = navigator.userAgent.toLowerCase();
  if (/edg\//.test(ua)) return "edge";
  if (/opr\/|opera/.test(ua)) return "opera";
  if (/firefox/.test(ua)) return "firefox";
  if (/samsungbrowser/.test(ua)) return "samsung";
  if (/chrome|chromium/.test(ua)) return "chrome";
  if (/safari/.test(ua)) return "safari";
  return "unknown";
}

async function postEvent(payload) {
  const body = {
    eventId: randomId(),
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    timestamp: new Date().toISOString(),
    platform: platform(),
    deviceCategory: deviceCategory(),
    browser: browser(),
    source: "roohi-hub",
    ...payload,
  };
  try {
    await fetch("/api/public/events", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    });
  } catch {
    // Analytics is best-effort and must not affect app behavior.
  }
}

const FEATURE_ROUTES = {
  "/prayer": "prayer",
  "/prayer-alarms": "prayer-alarms",
  "/qibla": "qibla",
  "/quran": "quran",
  "/names": "names",
  "/duas-azkar": "duas",
  "/tasbeeh": "tasbeeh",
  "/calendar": "calendar",
};

export function trackSessionStart() {
  if (sessionStorage.getItem("roohi.analytics.session-started") === "1") return;
  sessionStorage.setItem("roohi.analytics.session-started", "1");
  postEvent({ type: "session_start" });
}

export function trackVisit(pathname) {
  const feature = FEATURE_ROUTES[pathname];
  postEvent({
    type: feature ? "feature" : "visit",
    feature: feature || null,
  });
}

export function trackInstall() {
  postEvent({ type: "install" });
}
