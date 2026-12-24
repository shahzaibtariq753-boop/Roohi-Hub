import {
  errorResponse,
  getClientIp,
  getDb,
  getRoute,
  getUserAgent,
  hashPrivacyValue,
  json,
  readJson,
  requireMethod,
  safeText,
  validateCsrf,
} from "./lib/shared.mjs";

const FEATURE_IDS = [
  "quran",
  "prayer",
  "prayer-alarms",
  "qibla",
  "duas",
  "morning-azkar",
  "evening-azkar",
  "daily-azkar",
  "tasbeeh",
  "names",
  "calendar",
];

const EVENT_TYPES = ["visit", "feature", "interaction", "session_start", "session_end", "install"];
const PLATFORMS = ["android", "ios", "windows", "macos", "linux", "chromeos", "unknown"];
const DEVICE_CATEGORIES = ["mobile", "tablet", "desktop", "unknown"];
const BROWSERS = ["edge", "opera", "firefox", "samsung", "chrome", "safari", "unknown"];

async function ensureIndexes(db) {
  await db.collection("analytics_events").createIndex(
    { event_id: 1 },
    { unique: true, name: "unique_event_id" },
  );
  await db.collection("visitors").createIndex(
    { visitor_hash: 1 },
    { unique: true, name: "unique_visitor_hash" },
  );
  await db.collection("analytics_events").createIndex(
    { timestamp: -1, type: 1 },
    { name: "timestamp_type" },
  );
}

function parseTimestamp(value) {
  const timestamp = value ? new Date(value) : new Date();
  if (Number.isNaN(timestamp.getTime())) return null;
  const now = Date.now();
  if (timestamp.getTime() > now + 5 * 60 * 1000) return null;
  if (timestamp.getTime() < now - 24 * 60 * 60 * 1000) return null;
  return timestamp;
}

async function handleEvent(event) {
  requireMethod(event, ["POST"]);
  validateCsrf(event);
  const body = readJson(event);
  const eventId = safeText(body.eventId, 80);
  const visitorId = safeText(body.visitorId, 80);
  const sessionId = safeText(body.sessionId, 80);
  const type = safeText(body.type, 40);
  const feature = safeText(body.feature, 40);
  const timestamp = parseTimestamp(body.timestamp);
  if (
    !eventId
    || !visitorId
    || !sessionId
    || !EVENT_TYPES.includes(type)
    || !timestamp
    || (type === "feature" && !FEATURE_IDS.includes(feature))
  ) {
    return json(400, { error: "Invalid analytics event." });
  }
  const db = await getDb();
  const savedSettings = await db.collection("app_settings").findOne({ scope: "global" });
  const privacySettings = savedSettings?.settings?.privacySettings;
  if (privacySettings?.analyticsEnabled === false) {
    return json(202, { ok: true, disabled: true });
  }
  const retentionDays = [30, 90, 180, 365].includes(Number(privacySettings?.retentionDays))
    ? Number(privacySettings.retentionDays)
    : 365;
  const retentionCutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  await Promise.all([
    db.collection("analytics_events").deleteMany({ timestamp: { $lt: retentionCutoff } }),
    db.collection("visitors").deleteMany({ lastSeenAt: { $lt: retentionCutoff } }),
  ]);
  await ensureIndexes(db);
  const ua = getUserAgent(event);
  const platform = PLATFORMS.includes(body.platform) ? body.platform : "unknown";
  const deviceCategory = DEVICE_CATEGORIES.includes(body.deviceCategory)
    ? body.deviceCategory
    : "unknown";
  const browser = BROWSERS.includes(body.browser) ? body.browser : "unknown";
  const visitorHash = hashPrivacyValue(visitorId);
  const deviceHash = hashPrivacyValue(`${visitorId}:${ua}:${platform}`);
  const record = {
    event_id: eventId,
    type,
    feature: feature || null,
    timestamp,
    visitor_hash: visitorHash,
    device_hash: deviceHash,
    session_id: sessionId,
    platform,
    deviceCategory,
    browser,
    ip_hash: hashPrivacyValue(getClientIp(event)),
    source: safeText(body.source, 80) || "app",
  };
  try {
    await db.collection("analytics_events").insertOne(record);
  } catch (error) {
    if (error?.code === 11000) {
      return json(200, { ok: true, duplicate: true });
    }
    throw error;
  }
  const visitorUpdate = {
    $set: {
      lastSeenAt: timestamp,
      platform,
      deviceCategory,
      updatedAt: new Date(),
    },
    $setOnInsert: {
      visitor_hash: visitorHash,
      firstSeenAt: timestamp,
      sessionCount: 0,
      createdAt: new Date(),
    },
  };
  if (type === "session_start") {
    visitorUpdate.$inc = { sessionCount: 1 };
  }
  await db.collection("visitors").updateOne(
    { visitor_hash: visitorHash },
    visitorUpdate,
    { upsert: true },
  );
  return json(202, { ok: true });
}

async function handleSettings() {
  const db = await getDb();
  const saved = await db.collection("app_settings").findOne({ scope: "global" });
  const settings = saved?.settings || {};
  return json(200, {
    appName: settings.appName || "Roohi-Hub",
    maintenanceMode: settings.maintenanceMode === true,
    maintenanceMessage: settings.maintenanceMessage || "Roohi-Hub is temporarily unavailable.",
    featureVisibility: settings.featureVisibility || {},
    announcementMessage: settings.announcementMessage || "",
    privacySettings: {
      analyticsEnabled: settings.privacySettings?.analyticsEnabled !== false,
    },
  });
}

async function handleAnnouncements() {
  const db = await getDb();
  const now = new Date();
  const items = await db.collection("announcements").find({
    status: "published",
    $and: [
      {
        $or: [
          { publishAt: null },
          { publishAt: { $lte: now } },
        ],
      },
      {
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: now } },
        ],
      },
    ],
  }).sort({ publishAt: -1, createdAt: -1 }).limit(20).toArray();
  return json(200, {
    announcements: items.map(({ _id, title, message, publishAt, expiresAt }) => ({
      _id,
      title,
      message,
      publishAt,
      expiresAt,
    })),
  });
}

export async function handler(event) {
  try {
    const route = getRoute(event, "public");
    if (route[0] === "events") return await handleEvent(event);
    if (route[0] === "settings" && event.httpMethod === "GET") {
      return await handleSettings();
    }
    if (route[0] === "announcements" && event.httpMethod === "GET") {
      return await handleAnnouncements();
    }
    if (route[0] === "health" && event.httpMethod === "GET") {
      return json(200, { ok: true });
    }
    return json(404, { error: "Unknown public endpoint." });
  } catch (error) {
    console.error("Public API error", error);
    return errorResponse(error);
  }
}
