import { expect, test } from "@playwright/test";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

function testPhoto(index: number) {
  return { name: `mobile-${index}.png`, mimeType: "image/png", buffer: onePixelPng };
}

test("owner can check ownership and save a bounded mobile batch", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByRole("link", { name: "辨識是否已經擁有" })).toBeVisible();
  await page.getByRole("link", { name: "辨識是否已經擁有" }).click();
  await expect(page.getByRole("heading", { name: "開啟相片辨識工具" })).toBeVisible();
  await page.getByLabel("管理密碼").fill("mobile-test-password");
  await page.getByRole("button", { name: "登入" }).click();

  await expect(page.getByRole("heading", { name: "辨識是否已經擁有" })).toBeVisible();
  const cameraInput = page.locator('#ownership-check input[type="file"][capture="environment"]');
  await expect(cameraInput).toHaveAttribute("capture", "environment");
  await expect(page.getByLabel("從相簿選擇照片")).toBeVisible();
  await cameraInput.setInputFiles(testPhoto(1));
  await expect(page.getByText(/可能已經擁有|尚未找到明顯相符收藏/)).toBeVisible();
  await expect(page.getByText("測試收藏品", { exact: false }).first()).toBeVisible();

  const batchInput = page.locator('#batch-intake input[type="file"]');
  await batchInput.setInputFiles(Array.from({ length: 21 }, (_, index) => testPhoto(index + 1)));
  await expect(page.getByText("已選 20/20 張")).toBeVisible();
  await expect(page.getByText("一次最多 20 張", { exact: false })).toBeVisible();
  await expect(page.locator("#batch-intake article img")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("heading", { name: "批量新增收藏" })).toBeVisible();
  await page.locator('#batch-intake input[type="file"]').setInputFiles([testPhoto(1), testPhoto(2)]);
  await page.getByRole("button", { name: "開始辨識並儲存" }).click();
  await expect(page.getByText("已選 2/20 張 · 已儲存 2 張")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("待補資料", { exact: false }).first()).toBeVisible();

  await page.goto("/admin/duplicates");
  await expect(page.getByRole("heading", { name: "重複照片確認" })).toBeVisible();
  await expect(page.getByText("新上傳照片").first()).toBeVisible();
  await page.screenshot({ path: "test-results/mobile-ai-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "不是重複，兩筆分開保留" }).first().click();

  expect(consoleErrors).toEqual([]);
});
