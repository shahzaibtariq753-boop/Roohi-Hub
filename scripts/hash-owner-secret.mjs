import { randomBytes, scryptSync } from "node:crypto";

const value = process.argv[2];
if (!value) {
  console.error("Usage: node scripts/hash-owner-secret.mjs \"your-secret\"");
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(value, salt, 64).toString("hex");
console.log(`scrypt$${salt}$${hash}`);
