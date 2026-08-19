import { expect, test } from "@playwright/test";

test("camera control sends the touch directly to the file input", async ({ page }) => {
  await page.route("**/api/management-session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authenticated: true }),
    });
  });

  await page.goto("/admin/intake");
  const cameraInput = page.locator('#ownership-check input[type="file"][capture="environment"]');
  await expect(cameraInput).toBeAttached();

  const cameraControl = cameraInput.locator("..");
  const box = await cameraControl.boundingBox();
  expect(box).not.toBeNull();

  const hitTarget = await page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    return {
      tagName: element?.tagName,
      type: element?.getAttribute("type"),
      capture: element?.getAttribute("capture"),
    };
  }, {
    x: box!.x + box!.width / 2,
    y: box!.y + box!.height / 2,
  });

  expect(hitTarget).toEqual({
    tagName: "INPUT",
    type: "file",
    capture: "environment",
  });

  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.touchscreen.tap(
    box!.x + box!.width / 2,
    box!.y + box!.height / 2,
  );
  const fileChooser = await fileChooserPromise;
  expect(fileChooser.isMultiple()).toBe(false);
});
