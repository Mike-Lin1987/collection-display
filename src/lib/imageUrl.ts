export function imageUrlFromKey(imageKey: string | null | undefined) {
  if (!imageKey) return null;
  const safePath = imageKey
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  return `/api/images/${safePath}`;
}

export function imageKeyFromUrl(imageUrl: string | null | undefined) {
  if (!imageUrl) return null;

  let pathname: string;
  try {
    pathname = imageUrl.startsWith("/") ? new URL(imageUrl, "https://museum.local").pathname : new URL(imageUrl).pathname;
  } catch {
    throw new Error("圖片網址無效。");
  }

  const prefix = "/api/images/";
  if (!pathname.startsWith(prefix)) {
    throw new Error("圖片必須先上傳到收藏館。");
  }

  const segments = pathname
    .slice(prefix.length)
    .split("/")
    .map((segment) => decodeURIComponent(segment));
  if (
    segments.length < 2 ||
    (segments[0] !== "items" && segments[0] !== "categories") ||
    segments.some((segment) => !segment || segment === "." || segment === ".." || segment.includes("\\"))
  ) {
    throw new Error("圖片路徑無效。");
  }

  return segments.join("/");
}
