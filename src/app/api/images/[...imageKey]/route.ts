import { env } from "cloudflare:workers";

type ImageRouteContext = {
  params: Promise<{ imageKey: string[] }>;
};

function validSegments(segments: string[]) {
  return (
    segments.length >= 2 &&
    (segments[0] === "items" || segments[0] === "categories") &&
    segments.every(
      (segment) =>
        segment.length > 0 &&
        segment !== "." &&
        segment !== ".." &&
        !segment.includes("\\") &&
        !segment.includes("\0"),
    )
  );
}

async function isReferencedImage(imageKey: string) {
  const reference = await env.DB.prepare(
    `SELECT 1 AS present FROM categories WHERE cover_image_key = ?
     UNION ALL
     SELECT 1 AS present FROM items WHERE main_image_key = ?
     UNION ALL
     SELECT 1 AS present FROM item_images WHERE image_key = ?
     LIMIT 1`,
  )
    .bind(imageKey, imageKey, imageKey)
    .first<{ present: number }>();

  return Boolean(reference?.present);
}

export async function GET(_request: Request, context: ImageRouteContext) {
  const { imageKey: segments } = await context.params;
  if (!validSegments(segments)) {
    return Response.json({ error: "圖片路徑無效。" }, { status: 400 });
  }

  const imageKey = segments.join("/");
  if (!(await isReferencedImage(imageKey))) {
    return Response.json({ error: "找不到圖片。" }, { status: 404 });
  }

  const object = await env.IMAGES.get(imageKey);
  if (!object) {
    return Response.json({ error: "找不到圖片。" }, { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=3600, stale-while-revalidate=86400");
  headers.set("x-content-type-options", "nosniff");

  return new Response(object.body, { headers });
}
