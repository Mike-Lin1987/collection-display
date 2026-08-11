import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getImage } from "@/app/api/images/[...imageKey]/route";
import { createManagementSessionToken } from "@/lib/managementSession";
import { POST } from "./route";

const recognition = {
  name: "多美小汽車 Toyota Supra",
  brand: "Tomica",
  series: "No. 117",
  modelNo: "SCALE 1/60",
  year: 2024,
  description: "紅色 Toyota Supra 小汽車模型。",
  tags: ["Tomica", "Toyota", "小汽車"],
  uncertainFields: [],
  confidence: 0.93,
};

describe("Collection Intake API", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM item_tags"),
      env.DB.prepare("DELETE FROM tags"),
      env.DB.prepare("DELETE FROM item_images"),
      env.DB.prepare("DELETE FROM items"),
      env.DB.prepare("DELETE FROM categories"),
      env.DB.prepare("INSERT INTO categories (id, slug, name) VALUES (?, ?, ?)").bind(
        "category-tomica",
        "tomica",
        "多美小汽車",
      ),
    ]);
    const existingObjects = await env.IMAGES.list();
    await Promise.all(existingObjects.objects.map((object) => env.IMAGES.delete(object.key)));
  });

  it("saves one recognized Pending Details Collection Item and its readable photo", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(recognition) }],
          },
        ],
      }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([1, 2, 3])], "tomica.jpg", { type: "image/jpeg" }));
    formData.set("categoryId", "category-tomica");
    formData.set("imageHash", "1".repeat(64));
    formData.set("sequence", "1");
    formData.set("idempotencyKey", "batch-photo-idempotency-test-0001");

    const response = await POST(
      new Request("https://museum.test/api/collection-intake", {
        method: "POST",
        headers: { cookie: `collection_management_session=${token}` },
        body: formData,
      }),
    );

    expect(response.status).toBe(201);
    const payload = await response.json<{
      item: { id: string; name: string; mainImageUrl: string; pendingDetails: boolean; recognitionStatus: string };
    }>();
    expect(payload.item).toMatchObject({
      name: recognition.name,
      pendingDetails: true,
      recognitionStatus: "recognized",
    });
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM items").first()).toEqual({ count: 1 });

    const imagePath = new URL(payload.item.mainImageUrl, "https://museum.test").pathname
      .replace("/api/images/", "")
      .split("/");
    const imageResponse = await getImage(
      new Request(`https://museum.test${payload.item.mainImageUrl}`),
      { params: Promise.resolve({ imageKey: imagePath }) },
    );
    expect(imageResponse.status).toBe(200);
  });

  it("replays the saved item without another AI call or R2 object for the same idempotency key", async () => {
    const ai = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(recognition) }] }],
      }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const makeRequest = () => {
      const formData = new FormData();
      formData.set("file", new File([new Uint8Array([1, 2, 3])], "same.jpg", { type: "image/jpeg" }));
      formData.set("categoryId", "category-tomica");
      formData.set("imageHash", "1".repeat(64));
      formData.set("sequence", "1");
      formData.set("idempotencyKey", "batch-photo-idempotency-test-0002");
      return new Request("https://museum.test/api/collection-intake", {
        method: "POST",
        headers: { cookie: `collection_management_session=${token}` },
        body: formData,
      });
    };

    const first = await POST(makeRequest());
    const second = await POST(makeRequest());

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ replayed: true });
    expect(ai).toHaveBeenCalledTimes(1);
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM items").first()).toEqual({ count: 1 });
    expect((await env.IMAGES.list()).objects).toHaveLength(1);
  });

  it("does not save or upload when the browser aborts during recognition", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      if (init?.signal?.aborted) {
        return Promise.reject(new DOMException("Aborted", "AbortError"));
      }
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([4, 5, 6])], "abort.jpg", { type: "image/jpeg" }));
    formData.set("categoryId", "category-tomica");
    formData.set("imageHash", "0".repeat(64));
    formData.set("sequence", "1");
    formData.set("idempotencyKey", "batch-photo-idempotency-test-0003");
    const controller = new AbortController();
    const responsePromise = POST(new Request("https://museum.test/api/collection-intake", {
      method: "POST",
      headers: { cookie: `collection_management_session=${token}` },
      body: formData,
      signal: controller.signal,
    }));
    controller.abort();

    const response = await responsePromise;
    expect(response.status).toBe(499);
    expect(await env.DB.prepare("SELECT COUNT(*) AS count FROM items").first()).toEqual({ count: 0 });
    expect((await env.IMAGES.list()).objects).toHaveLength(0);
  });

  it("omits values that the recognizer marked uncertain", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "completed",
        output: [{
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify({
            ...recognition,
            brand: "Guessed Brand",
            description: "Guessed description",
            uncertainFields: ["brand", "description"],
          }) }],
        }],
      }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([7, 8, 9])], "uncertain.jpg", { type: "image/jpeg" }));
    formData.set("categoryId", "category-tomica");
    formData.set("imageHash", "1".repeat(64));
    formData.set("sequence", "1");
    formData.set("idempotencyKey", "batch-photo-idempotency-test-0004");

    const response = await POST(new Request("https://museum.test/api/collection-intake", {
      method: "POST",
      headers: { cookie: `collection_management_session=${token}` },
      body: formData,
    }));
    const payload = await response.json<{ item: { brand: string | null; description: string | null } }>();

    expect(payload.item.brand).toBeNull();
    expect(payload.item.description).toBeNull();
  });

  it("streams distinct recognizing, uploading, and saving progress states", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(recognition) }] }],
      }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([3, 2, 1])], "progress.jpg", { type: "image/jpeg" }));
    formData.set("categoryId", "category-tomica");
    formData.set("imageHash", "1".repeat(64));
    formData.set("sequence", "1");
    formData.set("idempotencyKey", "batch-photo-idempotency-test-0006");

    const response = await POST(new Request("https://museum.test/api/collection-intake", {
      method: "POST",
      headers: {
        cookie: `collection_management_session=${token}`,
        accept: "application/x-ndjson",
      },
      body: formData,
    }));
    const streamText = new TextDecoder().decode(await response.arrayBuffer());
    const events = streamText.trim().split("\n").map((line) => JSON.parse(line));

    expect(events.map((event) => event.type)).toEqual([
      "recognizing",
      "uploading",
      "saving",
      "result",
    ]);
    expect(events.at(-1)).toMatchObject({ type: "result", status: 201 });
  });

  it("still saves an accepted photo with a retryable placeholder when AI fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ error: { message: "upstream unavailable" } }, { status: 503 }),
    );
    const token = await createManagementSessionToken(
      "test-session-secret-with-at-least-32-characters",
    );
    const formData = new FormData();
    formData.set("file", new File([new Uint8Array([9, 8, 7])], "unknown.jpg", { type: "image/jpeg" }));
    formData.set("categoryId", "category-tomica");
    formData.set("imageHash", "0".repeat(64));
    formData.set("sequence", "2");
    formData.set("idempotencyKey", "batch-photo-idempotency-test-0005");

    const response = await POST(
      new Request("https://museum.test/api/collection-intake", {
        method: "POST",
        headers: { cookie: `collection_management_session=${token}` },
        body: formData,
      }),
    );

    expect(response.status).toBe(201);
    const payload = await response.json<{
      item: { name: string; pendingDetails: boolean; recognitionStatus: string };
      recognitionError: string;
    }>();
    expect(payload.item).toMatchObject({ pendingDetails: true, recognitionStatus: "failed" });
    expect(payload.item.name).toMatch(/^待辨識－\d{8}－02$/);
    expect(payload.recognitionError).toBe("AI 辨識暫時無法使用，請稍後再試。");
    expect(await env.IMAGES.list()).toMatchObject({ objects: [expect.any(Object)] });
  });
});
