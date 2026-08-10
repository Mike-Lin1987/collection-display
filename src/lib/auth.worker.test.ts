import { describe, expect, it } from "vitest";
import { assertAdminApi } from "./auth";

function requestFor(userId?: string) {
  const headers = new Headers();
  if (userId) headers.set("oai-authenticated-user-id", userId);
  return new Request("https://museum.test/api/items", { headers });
}

describe("Collection Owner authorization", () => {
  it("rejects an anonymous management request", async () => {
    const response = await assertAdminApi(requestFor());

    expect(response?.status).toBe(401);
  });

  it("rejects a signed-in non-owner", async () => {
    const response = await assertAdminApi(requestFor("visitor-1"));

    expect(response?.status).toBe(403);
  });

  it("allows the configured Collection Owner", async () => {
    await expect(assertAdminApi(requestFor("owner-1"))).resolves.toBeNull();
  });
});
