import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { createManagementSessionToken } from "@/lib/managementSession";
import { DELETE, GET, POST } from "./route";

describe("Management device session", () => {
  beforeEach(async () => {
    await env.DB.prepare("DELETE FROM management_login_attempts").run();
  });
  it("creates a secure device session for the correct management password", async () => {
    const response = await POST(
      new Request("https://museum.test/api/management-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "test-management-password" }),
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ authenticated: true });
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^collection_management_session=/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie.toLowerCase()).toContain("samesite=strict");
  });

  it("recognizes the signed session on the next request", async () => {
    const loginResponse = await POST(
      new Request("https://museum.test/api/management-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "test-management-password" }),
      }),
    );
    const cookie = loginResponse.headers.get("set-cookie")?.split(";", 1)[0] ?? "";

    const response = await GET(
      new Request("https://museum.test/api/management-session", {
        headers: { cookie },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ authenticated: true });
  });

  it("signs out by expiring the device session cookie", async () => {
    const response = await DELETE();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ authenticated: false });
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^collection_management_session=/);
    expect(cookie).toContain("Max-Age=0");
  });

  it("rejects an incorrect management password without issuing a cookie", async () => {
    const response = await POST(
      new Request("https://museum.test/api/management-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: "wrong-password" }),
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rate limits repeated password guesses at the Worker boundary", async () => {
    const request = () => new Request("https://museum.test/api/management-session", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.8" },
      body: JSON.stringify({ password: "wrong-password" }),
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await POST(request())).status).toBe(401);
    }
    const blocked = await POST(request());
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
  });

  it("does not accept tampered or expired session cookies", async () => {
    const secret = "test-session-secret-with-at-least-32-characters";
    const validToken = await createManagementSessionToken(secret);
    const expiredToken = await createManagementSessionToken(secret, Date.now(), -1);

    for (const token of [`${validToken}tampered`, expiredToken]) {
      const response = await GET(
        new Request("https://museum.test/api/management-session", {
          headers: { cookie: `collection_management_session=${token}` },
        }),
      );
      await expect(response.json()).resolves.toEqual({ authenticated: false });
    }
  });
});
