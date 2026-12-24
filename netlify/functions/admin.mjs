import {
  clearSessionCookie,
  createSession,
  ensureOwner,
  errorResponse,
  getDb,
  getClientIp,
  getQuery,
  getRoute,
  getUserAgent,
  hashPassword,
  isObjectId,
  json,
  logActivity,
  parseRange,
  rangeStart,
  readJson,
  requireMethod,
  requireOwner,
  safeText,
  sessionCookie,
  toObjectId,
  validateCsrf,
  validatePassword,
  verifyPassword,
  rateLimit,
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

const DEFAULT_SETTINGS = {
  appName: "Roohi-Hub",
  maintenanceMode: false,
  maintenanceMessage: "Roohi-Hub is temporarily unavailable.",
  featureVisibility: Object.fromEntries(FEATURE_IDS.map((id) => [id, true])),
  announcementMessage: "",
  notificationConfig: {
    pushConfigured: false,
    enabled: false,
  },
  privacySettings: {
    analyticsEnabled: true,
    retentionDays: 365,
  },
  dashboardPreferences: {},
};

function publicOwner(owner) {
  return {
    ownerId: owner.ownerId,
    email: owner.email,
    displayName: owner.displayName || "Roohi-Hub Owner",
    createdAt: owner.createdAt,
    preferences: owner.preferences || {},
  };
}

function normalizeSettings(input) {
  const output = {};
  if (typeof input.appName === "string") output.appName = safeText(input.appName, 80);
  if (typeof input.maintenanceMode === "boolean") output.maintenanceMode = input.maintenanceMode;
  if (typeof input.maintenanceMessage === "string") {
    output.maintenanceMessage = safeText(input.maintenanceMessage, 500);
  }
  if (input.featureVisibility && typeof input.featureVisibility === "object") {
    output.featureVisibility = Object.fromEntries(
      FEATURE_IDS.map((id) => [id, input.featureVisibility[id] !== false]),
    );
  }
  if (typeof input.announcementMessage === "string") {
    output.announcementMessage = safeText(input.announcementMessage, 500);
  }
  if (input.notificationConfig && typeof input.notificationConfig === "object") {
    output.notificationConfig = {
      pushConfigured: input.notificationConfig.pushConfigured === true,
      enabled: input.notificationConfig.enabled === true,
    };
  }
  if (input.privacySettings && typeof input.privacySettings === "object") {
    output.privacySettings = {
      analyticsEnabled: input.privacySettings.analyticsEnabled !== false,
      retentionDays: [30, 90, 180, 365].includes(Number(input.privacySettings.retentionDays))
        ? Number(input.privacySettings.retentionDays)
        : 365,
    };
  }
  if (input.dashboardPreferences && typeof input.dashboardPreferences === "object") {
    output.dashboardPreferences = input.dashboardPreferences;
  }
  return output;
}

async function getSettings(db) {
  const saved = await db.collection("app_settings").findOne({ scope: "global" });
  return {
    ...DEFAULT_SETTINGS,
    ...(saved?.settings || {}),
    featureVisibility: {
      ...DEFAULT_SETTINGS.featureVisibility,
      ...(saved?.settings?.featureVisibility || {}),
    },
  };
}

async function handleLogin(event) {
  requireMethod(event, ["POST"]);
  validateCsrf(event);
  const ip = getClientIp(event);
  if (!rateLimit(`login:${ip}`, 8, 15 * 60 * 1000)) {
    return json(429, { error: "Too many login attempts. Try again later." });
  }
  const body = readJson(event);
  const email = safeText(body.email, 254).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return json(400, { error: "Email and password are required." });
  }
  const owner = await ensureOwner();
  if (email !== owner.email || !verifyPassword(password, owner.passwordHash)) {
    return json(401, { error: "Owner credentials are invalid." });
  }
  const db = await getDb();
  const token = await createSession(db, owner.ownerId, event);
  await logActivity(db, owner.ownerId, "owner.login", "Owner logged in.", event);
  return json(200, { owner: publicOwner(owner) }, {
    "set-cookie": sessionCookie(token, event),
  });
}

async function handleRecovery(event) {
  requireMethod(event, ["POST"]);
  validateCsrf(event);
  const ip = getClientIp(event);
  if (!rateLimit(`recover:${ip}`, 4, 60 * 60 * 1000)) {
    return json(429, { error: "Too many recovery attempts. Try again later." });
  }
  const body = readJson(event);
  const email = safeText(body.email, 254).toLowerCase();
  const code = typeof body.recoveryCode === "string" ? body.recoveryCode : "";
  const password = typeof body.newPassword === "string" ? body.newPassword : "";
  const recoveryHash = process.env.OWNER_RECOVERY_HASH || "";
  if (!recoveryHash || !verifyPassword(code, recoveryHash)) {
    return json(401, { error: "Recovery code is invalid." });
  }
  if (!validatePassword(password)) {
    return json(400, { error: "Password must be 12-128 characters." });
  }
  const owner = await ensureOwner();
  if (email !== owner.email) {
    return json(401, { error: "Recovery identity is invalid." });
  }
  const db = await getDb();
  const passwordHash = hashPassword(password);
  await db.collection("owner").updateOne(
    { ownerId: owner.ownerId },
    { $set: { passwordHash, updatedAt: new Date() } },
  );
  await db.collection("owner_sessions").deleteMany({ ownerId: owner.ownerId });
  await logActivity(db, owner.ownerId, "owner.recovery", "Owner password recovered.", event);
  return json(200, { ok: true });
}

async function handleLogout(event) {
  requireMethod(event, ["POST"]);
  validateCsrf(event);
  const auth = await requireOwner(event);
  await auth.db.collection("owner_sessions").deleteOne({ _id: auth.session._id });
  await logActivity(auth.db, auth.owner.ownerId, "owner.logout", "Owner logged out.", event);
  return json(200, { ok: true }, { "set-cookie": clearSessionCookie(event) });
}

async function handlePassword(event) {
  requireMethod(event, ["POST"]);
  validateCsrf(event);
  const auth = await requireOwner(event);
  const body = readJson(event);
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  if (!verifyPassword(currentPassword, auth.owner.passwordHash)) {
    return json(401, { error: "Current password is invalid." });
  }
  if (!validatePassword(newPassword)) {
    return json(400, { error: "New password must be 12-128 characters." });
  }
  await auth.db.collection("owner").updateOne(
    { ownerId: auth.owner.ownerId },
    { $set: { passwordHash: hashPassword(newPassword), updatedAt: new Date() } },
  );
  await auth.db.collection("owner_sessions").deleteMany({
    ownerId: auth.owner.ownerId,
    _id: { $ne: auth.session._id },
  });
  await logActivity(auth.db, auth.owner.ownerId, "owner.password", "Owner password changed.", event);
  return json(200, { ok: true });
}

async function distinctCount(db, field, match = {}) {
  const values = await db.collection("analytics_events").distinct(field, match);
  return values.length;
}

async function aggregateOverview(db) {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const week = new Date(today);
  week.setDate(week.getDate() - 6);
  const month = new Date(today);
  month.setDate(month.getDate() - 29);

  const events = db.collection("analytics_events");
  const [
    totalVisitors,
    totalDevices,
    dau,
    wau,
    mau,
    sessions,
    featureInteractions,
    installations,
    registeredUsers,
    newUsers,
    returningUsers,
  ] = await Promise.all([
    distinctCount(db, "visitor_hash"),
    distinctCount(db, "device_hash"),
    distinctCount(db, "visitor_hash", { timestamp: { $gte: today } }),
    distinctCount(db, "visitor_hash", { timestamp: { $gte: week } }),
    distinctCount(db, "visitor_hash", { timestamp: { $gte: month } }),
    events.countDocuments({ type: "session_start" }),
    events.countDocuments({ type: "feature" }),
    events.countDocuments({ type: "install" }),
    db.collection("users").countDocuments({}),
    db.collection("visitors").countDocuments({ firstSeenAt: { $gte: today } }),
    db.collection("visitors").countDocuments({
      firstSeenAt: { $lt: today },
      lastSeenAt: { $gte: today },
    }),
  ]);

  const [daily, monthly, featureRanking, recentActivity] = await Promise.all([
    events.aggregate([
      { $match: { timestamp: { $gte: month } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
          visits: { $sum: 1 },
          visitors: { $addToSet: "$visitor_hash" },
        },
      },
      { $project: { date: "$_id", visits: 1, visitors: { $size: "$visitors" } } },
      { $sort: { date: 1 } },
    ]).toArray(),
    events.aggregate([
      { $match: { timestamp: { $gte: new Date(0) } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$timestamp" } },
          visits: { $sum: 1 },
          visitors: { $addToSet: "$visitor_hash" },
        },
      },
      { $project: { month: "$_id", visits: 1, visitors: { $size: "$visitors" } } },
      { $sort: { month: 1 } },
    ]).toArray(),
    events.aggregate([
      { $match: { type: "feature", feature: { $in: FEATURE_IDS } } },
      { $group: { _id: "$feature", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 11 },
    ]).toArray(),
    events.find({}, {
      projection: {
        type: 1,
        feature: 1,
        timestamp: 1,
        platform: 1,
        deviceCategory: 1,
      },
    }).sort({ timestamp: -1 }).limit(12).toArray(),
  ]);

  return {
    statistics: {
      totalInstallations: installations,
      totalUniqueVisitors: totalVisitors,
      totalUniqueDevices: totalDevices,
      registeredUsers,
      dau,
      wau,
      mau,
      newUsers,
      returningUsers,
      totalSessions: sessions,
      featureInteractions,
    },
    daily,
    monthly,
    featureRanking: featureRanking.map((item) => ({ feature: item._id, count: item.count })),
    recentActivity,
  };
}

async function aggregateAnalytics(db, range) {
  const start = rangeStart(range);
  const match = { timestamp: { $gte: start } };
  const events = db.collection("analytics_events");
  const [uniqueVisitors, sessions, featureUsage, deviceCategories, platformCategories, browserCategories, daily] =
    await Promise.all([
      distinctCount(db, "visitor_hash", match),
      events.countDocuments({ ...match, type: "session_start" }),
      events.aggregate([
        { $match: { ...match, type: "feature", feature: { $in: FEATURE_IDS } } },
        { $group: { _id: "$feature", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray(),
      events.aggregate([
        { $match: match },
        { $group: { _id: "$deviceCategory", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray(),
      events.aggregate([
        { $match: match },
        { $group: { _id: "$platform", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray(),
      events.aggregate([
        { $match: match },
        { $group: { _id: "$browser", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]).toArray(),
      events.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
            events: { $sum: 1 },
            visitors: { $addToSet: "$visitor_hash" },
          },
        },
        { $project: { date: "$_id", events: 1, visitors: { $size: "$visitors" } } },
        { $sort: { date: 1 } },
      ]).toArray(),
    ]);
  const [newVisitors, returningVisitors, firstVisit, lastActive] = await Promise.all([
    db.collection("visitors").countDocuments({ firstSeenAt: { $gte: start } }),
    db.collection("visitors").countDocuments({
      firstSeenAt: { $lt: start },
      lastSeenAt: { $gte: start },
    }),
    db.collection("visitors").find({}).sort({ firstSeenAt: 1 }).limit(1).next(),
    db.collection("visitors").find({}).sort({ lastSeenAt: -1 }).limit(1).next(),
  ]);
  return {
    range,
    uniqueVisitors,
    sessions,
    sessionFrequency: uniqueVisitors ? Number((sessions / uniqueVisitors).toFixed(2)) : 0,
    newVisitors,
    returningVisitors,
    firstVisitDate: firstVisit?.firstSeenAt || null,
    lastActiveDate: lastActive?.lastSeenAt || null,
    daily,
    featureUsage: featureUsage.map((item) => ({ feature: item._id, count: item.count })),
    deviceCategories: deviceCategories.map((item) => ({ category: item._id || "Unavailable", count: item.count })),
    platformCategories: platformCategories.map((item) => ({ platform: item._id || "Unavailable", count: item.count })),
    browserCategories: browserCategories.map((item) => ({ browser: item._id || "Unavailable", count: item.count })),
  };
}

async function aggregateInstallations(db, range) {
  const start = rangeStart(range);
  const match = { type: "install", timestamp: { $gte: start } };
  const events = db.collection("analytics_events");
  const [confirmed, today, last7, last30, monthly, platforms] = await Promise.all([
    events.countDocuments(match),
    events.countDocuments({
      type: "install",
      timestamp: { $gte: rangeStart("today") },
    }),
    events.countDocuments({
      type: "install",
      timestamp: { $gte: rangeStart("7d") },
    }),
    events.countDocuments({
      type: "install",
      timestamp: { $gte: rangeStart("30d") },
    }),
    events.aggregate([
      { $match: { type: "install" } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$timestamp" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray(),
    events.aggregate([
      { $match: match },
      { $group: { _id: "$platform", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).toArray(),
  ]);
  return {
    confirmed,
    today,
    last7,
    last30,
    monthly: monthly.map((item) => ({ month: item._id, count: item.count })),
    platforms: platforms.map((item) => ({ platform: item._id || "Unavailable", count: item.count })),
    estimated: 0,
    unavailable: "iOS installation confirmation is browser-dependent.",
  };
}

async function handleOverview(event) {
  requireMethod(event, ["GET"]);
  const auth = await requireOwner(event);
  return json(200, await aggregateOverview(auth.db));
}

async function handleAnalytics(event) {
  requireMethod(event, ["GET"]);
  const auth = await requireOwner(event);
  const range = getQuery(event).range || "30d";
  return json(200, await aggregateAnalytics(auth.db, range));
}

async function handleInstallations(event) {
  requireMethod(event, ["GET"]);
  const auth = await requireOwner(event);
  const range = getQuery(event).range || "30d";
  return json(200, await aggregateInstallations(auth.db, range));
}

async function handleUsers(event, route) {
  const auth = await requireOwner(event);
  if (route[0] === "users" && route.length === 1 && event.httpMethod === "GET") {
    const query = getQuery(event);
    const search = safeText(query.search, 100);
    const filter = {};
    if (search) {
      filter.$or = [
        { email: { $regex: search, $options: "i" } },
        { displayName: { $regex: search, $options: "i" } },
      ];
    }
    if (["active", "suspended"].includes(query.status)) filter.status = query.status;
    const users = await auth.db.collection("users").find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    const anonymousVisitors = await auth.db.collection("visitors").countDocuments({});
    return json(200, {
      registeredUsers: users.map(({ passwordHash, ...user }) => user),
      registeredCount: users.length,
      anonymousVisitors,
      registrationAvailable: false,
    });
  }
  if (route[0] === "users" && route.length === 3 && event.httpMethod === "POST") {
    validateCsrf(event);
    if (!isObjectId(route[1])) return json(400, { error: "Invalid user id." });
    const action = route[2];
    if (!["suspend", "restore", "delete"].includes(action)) {
      return json(404, { error: "Unknown user action." });
    }
    const body = readJson(event);
    if (action === "delete" && body.confirm !== true) {
      return json(400, { error: "Deletion confirmation is required." });
    }
    const id = toObjectId(route[1]);
    if (action === "delete") {
      await auth.db.collection("users").deleteOne({ _id: id });
    } else {
      await auth.db.collection("users").updateOne(
        { _id: id },
        { $set: { status: action === "suspend" ? "suspended" : "active", updatedAt: new Date() } },
      );
    }
    await logActivity(auth.db, auth.owner.ownerId, `user.${action}`, `Owner ${action}d a user account.`, event, { userId: route[1] });
    return json(200, { ok: true });
  }
  return json(404, { error: "Unknown users endpoint." });
}

async function handleSettings(event) {
  const auth = await requireOwner(event);
  if (event.httpMethod === "GET") {
    return json(200, await getSettings(auth.db));
  }
  requireMethod(event, ["PUT"]);
  validateCsrf(event);
  const body = readJson(event);
  const settings = normalizeSettings(body);
  await auth.db.collection("app_settings").updateOne(
    { scope: "global" },
    { $set: { settings, updatedAt: new Date() } },
    { upsert: true },
  );
  await logActivity(auth.db, auth.owner.ownerId, "settings.update", "Owner updated application settings.", event);
  return json(200, settings);
}

async function handleAnnouncements(event, route) {
  const auth = await requireOwner(event);
  const collection = auth.db.collection("announcements");
  if (event.httpMethod === "GET" && route.length === 0) {
    const items = await collection.find({}).sort({ createdAt: -1 }).limit(100).toArray();
    return json(200, { announcements: items });
  }
  validateCsrf(event);
  if (event.httpMethod === "POST" && route.length === 1) {
    const body = readJson(event);
    const title = safeText(body.title, 120);
    const message = safeText(body.message, 1000);
    if (!title || !message) return json(400, { error: "Title and message are required." });
    const item = {
      title,
      message,
      status: body.status === "published" ? "published" : "draft",
      publishAt: body.publishAt ? new Date(body.publishAt) : null,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await collection.insertOne(item);
    await logActivity(auth.db, auth.owner.ownerId, "announcement.create", "Owner created an announcement.", event, { announcementId: result.insertedId.toString() });
    return json(201, { announcement: { ...item, _id: result.insertedId } });
  }
  if (event.httpMethod === "PUT" && route.length === 2 && isObjectId(route[1])) {
    const body = readJson(event);
    const updates = {};
    if (typeof body.title === "string") updates.title = safeText(body.title, 120);
    if (typeof body.message === "string") updates.message = safeText(body.message, 1000);
    if (body.status === "draft" || body.status === "published") updates.status = body.status;
    if (body.publishAt !== undefined) updates.publishAt = body.publishAt ? new Date(body.publishAt) : null;
    if (body.expiresAt !== undefined) updates.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    updates.updatedAt = new Date();
    await collection.updateOne({ _id: toObjectId(route[1]) }, { $set: updates });
    await logActivity(auth.db, auth.owner.ownerId, "announcement.update", "Owner updated an announcement.", event, { announcementId: route[1] });
    return json(200, { ok: true });
  }
  if (event.httpMethod === "DELETE" && route.length === 2 && isObjectId(route[1])) {
    await collection.deleteOne({ _id: toObjectId(route[1]) });
    await logActivity(auth.db, auth.owner.ownerId, "announcement.delete", "Owner deleted an announcement.", event, { announcementId: route[1] });
    return json(200, { ok: true });
  }
  return json(404, { error: "Unknown announcements endpoint." });
}

async function handleContent(event, route) {
  const auth = await requireOwner(event);
  const collection = auth.db.collection("islamic_content");
  if (event.httpMethod === "GET" && route.length === 0) {
    const items = await collection.find({}).sort({ updatedAt: -1 }).limit(200).toArray();
    return json(200, { content: items });
  }
  validateCsrf(event);
  if (event.httpMethod === "POST" && route.length === 1) {
    const body = readJson(event);
    const type = safeText(body.type, 40);
    const title = safeText(body.title, 160);
    const text = safeText(body.text, 5000);
    if (!["dua", "azkar", "translation", "calendar", "other"].includes(type) || !title || !text) {
      return json(400, { error: "A valid content type, title, and text are required." });
    }
    const item = {
      type,
      title,
      text,
      sourceUrl: safeText(body.sourceUrl, 500),
      verified: body.verified === true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await collection.insertOne(item);
    await logActivity(auth.db, auth.owner.ownerId, "content.create", "Owner created Islamic content.", event, { contentId: result.insertedId.toString() });
    return json(201, { content: { ...item, _id: result.insertedId } });
  }
  if (event.httpMethod === "PUT" && route.length === 2 && isObjectId(route[1])) {
    const body = readJson(event);
    const updates = {};
    if (typeof body.title === "string") updates.title = safeText(body.title, 160);
    if (typeof body.text === "string") updates.text = safeText(body.text, 5000);
    if (typeof body.sourceUrl === "string") updates.sourceUrl = safeText(body.sourceUrl, 500);
    if (typeof body.verified === "boolean") updates.verified = body.verified;
    updates.updatedAt = new Date();
    await collection.updateOne({ _id: toObjectId(route[1]) }, { $set: updates });
    await logActivity(auth.db, auth.owner.ownerId, "content.update", "Owner updated Islamic content.", event, { contentId: route[1] });
    return json(200, { ok: true });
  }
  if (event.httpMethod === "DELETE" && route.length === 2 && isObjectId(route[1])) {
    await collection.deleteOne({ _id: toObjectId(route[1]) });
    await logActivity(auth.db, auth.owner.ownerId, "content.delete", "Owner deleted Islamic content.", event, { contentId: route[1] });
    return json(200, { ok: true });
  }
  return json(404, { error: "Unknown content endpoint." });
}

async function handleActivity(event) {
  requireMethod(event, ["GET"]);
  const auth = await requireOwner(event);
  const items = await auth.db.collection("owner_activity")
    .find({ ownerId: auth.owner.ownerId })
    .sort({ timestamp: -1 })
    .limit(250)
    .toArray();
  return json(200, { activity: items });
}

async function handleSessions(event, route) {
  const auth = await requireOwner(event);
  if (event.httpMethod === "GET" && route.length === 1) {
    const sessions = await auth.db.collection("owner_sessions")
      .find({ ownerId: auth.owner.ownerId })
      .sort({ lastSeenAt: -1 })
      .toArray();
    return json(200, {
      sessions: sessions.map((session) => ({
        _id: session._id,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        lastSeenAt: session.lastSeenAt,
        userAgent: session.userAgent,
        current: session._id.toString() === auth.session._id.toString(),
      })),
    });
  }
  validateCsrf(event);
  if (event.httpMethod === "DELETE" && route.length === 2 && isObjectId(route[1])) {
    await auth.db.collection("owner_sessions").deleteOne({
      _id: toObjectId(route[1]),
      ownerId: auth.owner.ownerId,
    });
    await logActivity(auth.db, auth.owner.ownerId, "session.revoke", "Owner revoked an owner session.", event, { sessionId: route[1] });
    return json(200, { ok: true });
  }
  return json(404, { error: "Unknown session endpoint." });
}

async function handleOwner(event, route) {
  const auth = await requireOwner(event);
  if (event.httpMethod === "GET" && route.length === 0) {
    return json(200, { owner: publicOwner(auth.owner) });
  }
  if (event.httpMethod === "PUT" && route.length === 0) {
    validateCsrf(event);
    const body = readJson(event);
    const displayName = safeText(body.displayName, 80);
    const preferences = body.preferences && typeof body.preferences === "object"
      ? body.preferences
      : {};
    await auth.db.collection("owner").updateOne(
      { ownerId: auth.owner.ownerId },
      { $set: { displayName: displayName || auth.owner.displayName, preferences, updatedAt: new Date() } },
    );
    await logActivity(auth.db, auth.owner.ownerId, "owner.profile", "Owner updated account preferences.", event);
    return json(200, { ok: true });
  }
  return json(404, { error: "Unknown owner endpoint." });
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

async function handleExport(event) {
  requireMethod(event, ["GET"]);
  const auth = await requireOwner(event);
  const range = getQuery(event).range || "30d";
  const data = await aggregateAnalytics(auth.db, range);
  const rows = [
    ["metric", "value"],
    ["range", data.range],
    ["uniqueVisitors", data.uniqueVisitors],
    ["sessions", data.sessions],
    ["sessionFrequency", data.sessionFrequency],
    ["newVisitors", data.newVisitors],
    ["returningVisitors", data.returningVisitors],
  ];
  data.daily.forEach((item) => rows.push([item.date, item.visitors]));
  const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  await logActivity(auth.db, auth.owner.ownerId, "reports.export", "Owner exported analytics CSV.", event, { range });
  return {
    statusCode: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="roohi-hub-${range}.csv"`,
      "cache-control": "no-store",
    },
    body: csv,
  };
}

export async function handler(event) {
  try {
    const route = getRoute(event, "admin");
    const endpoint = route[0];
    if (endpoint === "login") return await handleLogin(event);
    if (endpoint === "recover") return await handleRecovery(event);
    if (endpoint === "logout") return await handleLogout(event);
    if (endpoint === "password") return await handlePassword(event);
    if (endpoint === "me") {
      requireMethod(event, ["GET"]);
      const auth = await requireOwner(event);
      return json(200, { owner: publicOwner(auth.owner) });
    }
    if (endpoint === "overview") return await handleOverview(event);
    if (endpoint === "analytics") return await handleAnalytics(event);
    if (endpoint === "installations") return await handleInstallations(event);
    if (endpoint === "users") return await handleUsers(event, route);
    if (endpoint === "settings") return await handleSettings(event);
    if (endpoint === "announcements") return await handleAnnouncements(event, route);
    if (endpoint === "content") return await handleContent(event, route);
    if (endpoint === "activity") return await handleActivity(event);
    if (endpoint === "sessions") return await handleSessions(event, route);
    if (endpoint === "owner") return await handleOwner(event, route.slice(1));
    if (endpoint === "reports" && route[1] === "export") return await handleExport(event);
    return json(404, { error: "Unknown admin endpoint." });
  } catch (error) {
    console.error("Admin API error", error);
    return errorResponse(error);
  }
}
