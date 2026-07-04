export const HASH_SIZE = 8;
export const HASH_BITS = HASH_SIZE * HASH_SIZE;

export function calculateHashDistance(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b || a.length !== b.length) return HASH_BITS;

  let distance = 0;
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) distance += 1;
  }
  return distance;
}

export function compareImageHash(a: string | null | undefined, b: string | null | undefined) {
  const distance = calculateHashDistance(a, b);
  return Math.max(0, 1 - distance / HASH_BITS);
}

export function buildAverageHashFromPixels(grays: number[]) {
  if (grays.length !== HASH_BITS) {
    throw new Error(`Expected ${HASH_BITS} grayscale values.`);
  }
  const average = grays.reduce((sum, value) => sum + value, 0) / grays.length;
  return grays.map((value) => (value >= average ? "1" : "0")).join("");
}

export async function generateImageHash(file: File | Blob) {
  if (typeof window === "undefined") {
    throw new Error("generateImageHash is intended for browser uploads.");
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not load selected image."));
      element.src = imageUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = HASH_SIZE;
    canvas.height = HASH_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Canvas is unavailable.");

    context.drawImage(image, 0, 0, HASH_SIZE, HASH_SIZE);
    const pixels = context.getImageData(0, 0, HASH_SIZE, HASH_SIZE).data;
    const grays: number[] = [];
    for (let index = 0; index < pixels.length; index += 4) {
      grays.push(
        Math.round(
          pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114,
        ),
      );
    }
    return buildAverageHashFromPixels(grays);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
