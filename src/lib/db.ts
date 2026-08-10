import "server-only";

import { env } from "cloudflare:workers";

export function isDatabaseConfigured() {
  return Boolean(env.DB);
}

export function getDb() {
  if (!env.DB) {
    throw new Error("D1 binding DB is not configured.");
  }

  return env.DB;
}
