import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";

const DATABASE_NAME = process.env.MONGODB_DB || "roohi_hub";
const OWNER_ID = "single-owner";
const SESSION_COOKIE = "roohi_owner_session";
let mongoClient;

export function json(statusCode, body, headers = {}) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
    body: JSON.stringify(body),
  };
}

export function readJson(event) {
  try {
    if (!event.body) return {};
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON body."), { statusCode: 400 });
  }
}

export function getRoute(event, namespace) {
  const path = event.path || "";
  const marker = `/${namespace}`;
  const markerIndex = path.indexOf(marker);
  if (markerIndex >= 0) {
    return path
      .slice(markerIndex + marker.length)
      .split("/")
      .filter(Boolean);
  }
  return path
    .replace(/^\/\.netlify\/functions\/[^/]+/, "")
    .split("/")
    .filter(Boolean);
}

export function getClientIp(event) {
  const headers = event.headers || {};
  const forwarded = headers["x-forwarded-for"] || headers["x-nf-client-connection-ip"];
  return String(forwarded || headers["client-ip"] || "unknown").split(",")[0].trim();
}

export function getUserAgent(event) {
  return String(event.headers?.["user-agent"] || "unknown").slice(0, 300);
}

export function getCookie(event, name) {
  const cookieHeader = event.headers?.cookie || event.headers?.Cookie || "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

export function sessionCookie(token, event, maxAge = 28800) {
  const host = event.headers?.host || "";
  const secure = !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export function clearSessionCookie(event) {
  const host = event.headers?.host || "";
  const secure = !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPrivacyValue(value) {
  const secret = process.env.OWNER_SESSION_SECRET || "";
  if (!secret) {
    throw Object.assign(new Error("Session secret is not configured."), { statusCode: 503 });
  }
  return createHash("sha256").update(`${secret}:${value}`).digest("hex");
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== "string") return false;
  const [scheme, salt, hash] = storedHash.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  try {
    const actual = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function validatePassword(password) {
  return typeof password === "string" && password.length >= 12 && password.length <= 128;
}

export async function getDb() {
  if (!process.env.MONGODB_URI) {
    throw Object.assign(new Error("Database is not configured."), { statusCode: 503 });
  }
  if (!mongoClient) {
    mongoClient = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    });
    await mongoClient.connect();
  }
  return mongoClient.db(DATABASE_NAME);
}

export async function ensureOwner() {
  const db = await getDb();
  const owners = db.collection("owner");
  let owner = await owners.findOne({ ownerId: OWNER_ID });
  const envEmail = String(process.env.OWNER_EMAIL || "").trim().toLowerCase();
  const envPasswordHash = process.env.OWNER_PASSWORD_HASH || "";
  if (!owner) {
    if (!envEmail || !envPasswordHash) {
      throw Object.assign(new Error("Owner environment configuration is incomplete."), { statusCode: 503 });
    }
    if (!/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/i.test(envPasswordHash)) {
      throw Object.assign(new Error("Owner password hash is invalid."), { statusCode: 503 });
    }
    owner = {
      ownerId: OWNER_ID,
      email: envEmail,
      passwordHash: envPasswordHash,
      displayName: "Roohi-Hub Owner",
      createdAt: new Date(),
      updatedAt: new Date(),
      preferences: {},
    };
    await owners.insertOne(owner);
  }
  if (!envEmail || owner.email !== envEmail) {
    throw Object.assign(new Error("Configured owner identity does not match this database."), { statusCode: 503 });
  }
  return owner;
}

export async function createSession(db, ownerId, event) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const session = {
    ownerId,
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
    lastSeenAt: now,
    ipHash: hashPrivacyValue(getClientIp(event)),
    userAgent: getUserAgent(event),
  };
  await db.collection("owner_sessions").insertOne(session);
  return token;
}

export async function requireOwner(event) {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token) {
    throw Object.assign(new Error("Owner authentication required."), { statusCode: 401 });
  }
  const db = await getDb();
  const session = await db.collection("owner_sessions").findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) {
    throw Object.assign(new Error("Session is invalid or expired."), { statusCode: 401 });
  }
  const owner = await db.collection("owner").findOne({ ownerId: OWNER_ID });
  if (!owner || owner.ownerId !== session.ownerId) {
    throw Object.assign(new Error("Owner account is unavailable."), { statusCode: 403 });
  }
  await db.collection("owner_sessions").updateOne(
    { _id: session._id },
    { $set: { lastSeenAt: new Date() } },
  );
  return { db, owner, session };
}

export async function logActivity(db, ownerId, action, description, event, metadata = {}) {
  await db.collection("owner_activity").insertOne({
    ownerId,
    action,
    description,
    metadata,
    timestamp: new Date(),
    ipHash: hashPrivacyValue(getClientIp(event)),
    userAgent: getUserAgent(event),
  });
}

export function parseRange(value) {
  const ranges = {
    today: 1,
    "7d": 7,
    "30d": 30,
    "90d": 90,
    all: null,
  };
  return ranges[value] ?? 30;
}

export function rangeStart(range) {
  const days = parseRange(range);
  if (days === null) return new Date(0);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start;
}

export function isObjectId(value) {
  return typeof value === "string" && ObjectId.isValid(value);
}

export function toObjectId(value) {
  return new ObjectId(value);
}

export function safeText(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function errorResponse(error) {
  const statusCode = error.statusCode || 500;
  const message =
    statusCode >= 500
      ? "The request could not be completed."
      : error.message || "The request could not be completed.";
  return json(statusCode, { error: message });
}

export function methodNotAllowed() {
  return json(405, { error: "Method not allowed." });
}

export function requireMethod(event, methods) {
  if (!methods.includes(event.httpMethod)) {
    throw Object.assign(new Error("Method not allowed."), { statusCode: 405 });
  }
}

export function getQuery(event) {
  return event.queryStringParameters || {};
}

export function getOrigin(event) {
  return event.headers?.origin || event.headers?.referer || "";
}

export function isSameOrigin(event) {
  const origin = getOrigin(event);
  if (!origin) return true;
  const host = event.headers?.host;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function validateCsrf(event) {
  if (!isSameOrigin(event)) {
    throw Object.assign(new Error("Request origin is not allowed."), { statusCode: 403 });
  }
}

export function rateLimit(key, limit = 5, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const store = rateLimit.store || (rateLimit.store = new Map());
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}
