import { getDb } from "./db";
import { settingsSchema } from "./validation";

const SETTINGS_KEY = "collection-settings";

export async function getSettings() {
  const record = await getDb()
    .prepare("SELECT value FROM settings WHERE key = ? LIMIT 1")
    .bind(SETTINGS_KEY)
    .first<{ value: string }>();

  if (!record) return settingsSchema.parse({});

  try {
    return settingsSchema.parse(JSON.parse(record.value));
  } catch {
    return settingsSchema.parse({});
  }
}

export async function updateSettings(input: unknown) {
  const value = settingsSchema.parse(input);
  const encoded = JSON.stringify(value);
  await getDb()
    .prepare(
      `INSERT INTO settings (id, key, value) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    )
    .bind(crypto.randomUUID(), SETTINGS_KEY, encoded)
    .run();
  return value;
}
