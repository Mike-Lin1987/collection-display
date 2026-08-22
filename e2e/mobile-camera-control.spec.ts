import { expect, test } from "@playwright/test";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const recognitionResponse = {
  recognition: {
    name: "測試收藏品",
    brand: null,
    series: null,
    modelNo: null,
    year: null,
    description: "測試辨識結果",
    tags: [],
    uncertainFields: [],
    confidence: 0.9,
  },
  candidates: [],
  conclusion: "通常視為新收藏",
};

const testPhoto = {
  name: "camera-test.png",
  mimeType: "image/png",
  buffer: onePixelPng,
};

test("camera control sends the touch directly to the file input", async ({ page }) => {
  await page.route("**/api/management-session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authenticated: true }),
    });
  });
  await page.route("**/api/ownership-check", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(recognitionResponse),
    });
  });

  await page.goto("/admin/intake");
  const cameraInput = page.locator('#ownership-check input[type="file"][capture="environment"]');
  await expect(cameraInput).toBeAttached();

  const cameraControl = cameraInput.locator("..");
  await cameraControl.scrollIntoViewIfNeeded();
  const box = await cameraControl.boundingBox();
  expect(box).not.toBeNull();

  const inset = 6;
  const touchPoints = [
    { x: box!.x + inset, y: box!.y + inset },
    { x: box!.x + box!.width - inset, y: box!.y + inset },
    { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 },
    { x: box!.x + inset, y: box!.y + box!.height - inset },
    { x: box!.x + box!.width - inset, y: box!.y + box!.height - inset },
  ];

  for (const point of touchPoints) {
    const hitTarget = await page.evaluate(({ x, y }) => {
      const element = document.elementFromPoint(x, y);
      return {
        tagName: element?.tagName,
        type: element?.getAttribute("type"),
        capture: element?.getAttribute("capture"),
      };
    }, point);

    expect(hitTarget).toEqual({
      tagName: "INPUT",
      type: "file",
      capture: "environment",
    });
  }

  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.touchscreen.tap(
    box!.x + box!.width / 2,
    box!.y + box!.height / 2,
  );
  const fileChooser = await fileChooserPromise;
  expect(fileChooser.isMultiple()).toBe(false);
  await fileChooser.setFiles(testPhoto);

  await expect(page.getByText("正在辨識")).toBeVisible();
  await expect(page.getByAltText("本次辨識照片")).toBeVisible();
  await expect(page.getByText("通常視為新收藏")).toBeVisible();

  await page.getByRole("button", { name: "關閉結果並重新拍照" }).click();
  const albumInput = page.getByLabel("從相簿選擇照片");
  const albumBox = await albumInput.locator("..").boundingBox();
  expect(albumBox).not.toBeNull();

  const albumChooserPromise = page.waitForEvent("filechooser");
  await page.touchscreen.tap(
    albumBox!.x + albumBox!.width / 2,
    albumBox!.y + albumBox!.height / 2,
  );
  const albumChooser = await albumChooserPromise;
  await albumChooser.setFiles(testPhoto);
  await expect(page.getByText("正在辨識")).toBeVisible();
  await expect(page.getByText("通常視為新收藏")).toBeVisible();
});
