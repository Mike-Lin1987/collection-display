export function normalizeText(value: string | number | null | undefined) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bigrams(value: string) {
  const text = normalizeText(value).replace(/\s/g, "");
  if (!text) return new Set<string>();
  if (text.length === 1) return new Set([text]);

  const result = new Set<string>();
  for (let index = 0; index < text.length - 1; index += 1) {
    result.add(text.slice(index, index + 2));
  }
  return result;
}

export function calculateTextSimilarity(a: string | null | undefined, b: string | null | undefined) {
  const left = normalizeText(a);
  const right = normalizeText(b);

  if (!left && !right) return 0;
  if (left === right) return 1;

  const leftBigrams = bigrams(left);
  const rightBigrams = bigrams(right);
  if (!leftBigrams.size || !rightBigrams.size) return 0;

  let matches = 0;
  leftBigrams.forEach((gram) => {
    if (rightBigrams.has(gram)) matches += 1;
  });

  return (2 * matches) / (leftBigrams.size + rightBigrams.size);
}

export function calculateFieldMatchScore(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
  maxScore: number,
) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (!left || !right) return 0;
  if (left === right) return maxScore;
  return Math.round(calculateTextSimilarity(left, right) * maxScore);
}
