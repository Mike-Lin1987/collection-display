import { del, put } from "@vercel/blob";

function safeBlobPathSegment(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[^\p{Letter}\p{Number}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export async function uploadItemImage(file: File | Blob, filename: string) {
  const cleanName = safeBlobPathSegment(filename || "collection-image");
  const pathname = `items/${Date.now()}-${cleanName}`;
  const blob = await put(pathname, file, {
    access: "public",
    addRandomSuffix: true,
  });
  return blob.url;
}

export async function uploadMultipleItemImages(files: File[], prefix = "collection-image") {
  const uploads = files.map((file, index) =>
    uploadItemImage(file, `${prefix}-${index + 1}-${file.name}`),
  );
  return Promise.all(uploads);
}

export async function deleteItemImage(imageUrl: string | null | undefined) {
  if (!imageUrl) return;
  await del(imageUrl);
}
