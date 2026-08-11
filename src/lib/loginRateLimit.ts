import "server-only";

import { getDb } from "./db";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Attempt = {
  failures: number;
  windowStartedAt: number;
  blockedUntil: number;
};

async function identifierHash(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function loginIdentifier(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim() ||
    "unknown-client"
  );
}

export async function loginRetryAfter(identifier: string, now = Date.now()) {
  const key = await identifierHash(identifier);
  const attempt = await getDb()
    .prepare(
      "SELECT failures, window_started_at AS windowStartedAt, blocked_until AS blockedUntil FROM management_login_attempts WHERE identifier = ?",
    )
    .bind(key)
    .first<Attempt>();
  if (!attempt || attempt.blockedUntil <= now) return 0;
  return Math.max(1, Math.ceil((attempt.blockedUntil - now) / 1000));
}

export async function recordLoginFailure(identifier: string, now = Date.now()) {
  const key = await identifierHash(identifier);
  const current = await getDb()
    .prepare(
      "SELECT failures, window_started_at AS windowStartedAt, blocked_until AS blockedUntil FROM management_login_attempts WHERE identifier = ?",
    )
    .bind(key)
    .first<Attempt>();
  const withinWindow = Boolean(current && now - current.windowStartedAt < WINDOW_MS);
  const failures = withinWindow ? (current?.failures || 0) + 1 : 1;
  const windowStartedAt = withinWindow ? current!.windowStartedAt : now;
  const blockedUntil = failures >= MAX_FAILURES ? now + WINDOW_MS : 0;
  await getDb()
    .prepare(
      `INSERT INTO management_login_attempts
        (identifier, failures, window_started_at, blocked_until, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(identifier) DO UPDATE SET
        failures = excluded.failures,
        window_started_at = excluded.window_started_at,
        blocked_until = excluded.blocked_until,
        updated_at = excluded.updated_at`,
    )
    .bind(key, failures, windowStartedAt, blockedUntil, now)
    .run();
}

export async function clearLoginFailures(identifier: string) {
  const key = await identifierHash(identifier);
  await getDb().prepare("DELETE FROM management_login_attempts WHERE identifier = ?").bind(key).run();
}
