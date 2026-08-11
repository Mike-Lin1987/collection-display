import { calculateHashDistance } from "./imageHash";
import {
  getItemsAwaitingDuplicateReview,
  getItemsByCategory,
  searchItems,
  type ItemView,
} from "./items";
import { calculateFieldMatchScore, calculateTextSimilarity } from "./textSimilarity";
import { duplicateCheckSchema, type DuplicateCheckInput } from "./validation";

type CandidateInput = DuplicateCheckInput & {
  name?: string | null;
};

type MatchableItem = Pick<
  ItemView,
  "name" | "categoryId" | "brand" | "series" | "modelNo" | "imageHash" | "year"
>;

export type DuplicateCandidate = {
  item: ItemView;
  score: number;
  level: "高度可能已收藏" | "可能相似，建議確認" | "低度相似" | "通常視為新收藏";
  reasons: string[];
};

export function candidateLevel(score: number): DuplicateCandidate["level"] {
  if (score >= 90) return "高度可能已收藏";
  if (score >= 70) return "可能相似，建議確認";
  if (score >= 50) return "低度相似";
  return "通常視為新收藏";
}

export function calculateDuplicateScore(input: CandidateInput, existing: MatchableItem) {
  let score = 0;

  score += Math.round(calculateTextSimilarity(input.inputName || input.name, existing.name) * 35);
  if (input.categoryId && input.categoryId === existing.categoryId) score += 15;
  score += calculateFieldMatchScore(input.brand, existing.brand, 10);
  score += calculateFieldMatchScore(input.series, existing.series, 15);
  score += calculateFieldMatchScore(input.modelNo, existing.modelNo, 20);

  if (input.imageHash && existing.imageHash) {
    const distance = calculateHashDistance(input.imageHash, existing.imageHash);
    if (distance <= 6) score += 25;
    else if (distance <= 12) score += 18;
    else if (distance <= 20) score += 10;
  }

  if (input.year && existing.year && input.year === existing.year) score += 5;
  return Math.min(100, score);
}

export function explainDuplicateReasons(input: CandidateInput, existing: MatchableItem) {
  const reasons: string[] = [];
  const nameSimilarity = calculateTextSimilarity(input.inputName || input.name, existing.name);
  if (nameSimilarity >= 0.72) reasons.push("名稱相似");
  if (input.categoryId && input.categoryId === existing.categoryId) reasons.push("分類相同");
  if (calculateFieldMatchScore(input.brand, existing.brand, 10) >= 10) reasons.push("品牌相同");
  if (calculateFieldMatchScore(input.series, existing.series, 15) >= 15) reasons.push("系列相同");
  if (calculateFieldMatchScore(input.modelNo, existing.modelNo, 20) >= 20) {
    reasons.push("型號 / 商品碼相同");
  }
  if (input.imageHash && existing.imageHash) {
    const distance = calculateHashDistance(input.imageHash, existing.imageHash);
    if (distance <= 12) reasons.push(`圖片 hash 相似，距離 ${distance}`);
  }
  if (input.year && existing.year && input.year === existing.year) reasons.push("年份相同");
  return reasons.length ? reasons : ["整體資料略有相似"];
}

export async function checkDuplicateItem(input: unknown) {
  const data = duplicateCheckSchema.parse(input);
  const items = data.categoryId
    ? await getItemsByCategory(data.categoryId)
    : await searchItems();

  return items
    .map((item) => {
      const score = calculateDuplicateScore(data, item);
      return {
        item,
        score,
        level: candidateLevel(score),
        reasons: explainDuplicateReasons(data, item),
      } satisfies DuplicateCandidate;
    })
    .filter((candidate) => candidate.score >= 30)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

export async function getDuplicateReviewGroups() {
  const newItems = await getItemsAwaitingDuplicateReview();
  return Promise.all(
    newItems.map(async (newItem) => ({
      newItem,
      candidates: (
        await checkDuplicateItem({
          inputName: newItem.name,
          categoryId: newItem.categoryId,
          brand: newItem.brand,
          series: newItem.series,
          modelNo: newItem.modelNo,
          year: newItem.year,
          imageHash: newItem.imageHash,
          tags: newItem.tags,
        })
      )
        .filter((candidate) => candidate.item.id !== newItem.id)
        .slice(0, 3),
    })),
  );
}
