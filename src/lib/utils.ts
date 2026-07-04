type ClassValue = string | number | false | null | undefined | Record<string, boolean>;

export function cn(...inputs: ClassValue[]) {
  return inputs
    .flatMap((input) => {
      if (!input) return [];
      if (typeof input === "object") {
        return Object.entries(input)
          .filter(([, enabled]) => enabled)
          .map(([key]) => key);
      }
      return [String(input)];
    })
    .join(" ");
}

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "未填寫";
  return new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function formatPrice(
  price: number | string | null | undefined,
  currency?: string | null,
) {
  if (price === null || price === undefined || price === "") return "未填寫";
  return `${currency || "TWD"} ${Number(price).toLocaleString("zh-TW")}`;
}

export function safeJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
