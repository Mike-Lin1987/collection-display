import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { getSettings, updateSettings } from "./settings";

describe("collection settings", () => {
  beforeEach(async () => {
    await env.DB.prepare("DELETE FROM settings").run();
  });

  it("persists common tags, brands, and statuses in D1", async () => {
    expect(await getSettings()).toMatchObject({
      statuses: ["全新", "良好", "展示中", "已收納"],
    });

    await updateSettings({
      tags: ["寶可夢", "娃娃"],
      brands: ["Pokemon Center"],
      statuses: ["展示中", "已收納"],
    });

    await expect(getSettings()).resolves.toEqual({
      tags: ["寶可夢", "娃娃"],
      brands: ["Pokemon Center"],
      statuses: ["展示中", "已收納"],
    });
  });
});
