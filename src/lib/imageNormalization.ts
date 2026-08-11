export const NORMALIZED_IMAGE_MAX_EDGE = 2048;
export const NORMALIZED_IMAGE_QUALITY = 0.88;

export function fitImageDimensions(width: number, height: number, maxEdge = NORMALIZED_IMAGE_MAX_EDGE) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("圖片尺寸無效。");
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function isHeic(file: File) {
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.(?:heic|heif)$/i.test(file.name)
  );
}

function jpegFilename(filename: string) {
  const stem = filename.replace(/\.[^.]+$/, "") || "collection-photo";
  return `${stem}.jpg`;
}

export async function normalizeImageFile(file: File) {
  if (!file.size) throw new Error("圖片檔案是空的。");
  if (typeof createImageBitmap !== "function") {
    throw new Error("此瀏覽器無法處理照片，請改用最新版 Safari 或 Chrome。");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (isHeic(file)) {
      throw new Error("此瀏覽器無法讀取 HEIC／HEIF，請先在手機中轉成 JPEG 後再選擇。");
    }
    throw new Error("無法讀取這張照片，請改選 JPEG、PNG、WebP 或 GIF 圖片。");
  }

  try {
    const dimensions = fitImageDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("此瀏覽器無法處理照片。");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, dimensions.width, dimensions.height);
    context.drawImage(bitmap, 0, 0, dimensions.width, dimensions.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("照片壓縮失敗，請再試一次。"))),
        "image/jpeg",
        NORMALIZED_IMAGE_QUALITY,
      );
    });

    return new File([blob], jpegFilename(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}
