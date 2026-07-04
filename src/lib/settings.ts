import { getDb } from "./db";
import { settingsSchema } from "./validation";

export async function getSettings() {
  const db = getDb();
  const record = await db.setting.findUnique({ where: { key: "collection-settings" } });
  return settingsSchema.parse(record?.value ?? {});
}

export async function updateSettings(input: unknown) {
  const value = settingsSchema.parse(input);
  return getDb().setting.upsert({
    where: { key: "collection-settings" },
    create: { key: "collection-settings", value },
    update: { value },
  });
}
