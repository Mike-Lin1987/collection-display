import { calculateHashDistance } from "../imageHash";
import { calculateFieldMatchScore, calculateTextSimilarity } from "../textSimilarity";
import type { AiRecognitionCandidate } from "./schemas";

export type OwnedItemForAiMatch = {
  id: string;
  categoryId: string;
  name: string;
  brand?: string | null;
  series?: string | null;
  modelNo?: string | null;
  year?: number | null;
  imageHash?: string | null;
  tags?: string[];
};

export type AiOwnedMatchContext = {
  categoryId?: string | null;
  imageHash?: string | null;
};

export type AiOwnedMatchScore = {
  score: number;
  level: "high" | "possible" | "low" | "new";
  reasons: string[];
};

export function aiMatchLevel(score: number): AiOwnedMatchScore["level"] {
  if (score >= 90) return "high";
  if (score >= 70) return "possible";
  if (score >= 50) return "low";
  return "new";
}

export function scoreOwnedItemMatch(
  candidate: AiRecognitionCandidate,
  item: OwnedItemForAiMatch,
  context: AiOwnedMatchContext = {},
): AiOwnedMatchScore {
  let score = 0;
  const reasons: string[] = [];

  const nameScore = Math.round(calculateTextSimilarity(candidate.name, item.name) * 35);
  score += nameScore;
  if (nameScore >= 25) reasons.push("name_similar");

  if (context.categoryId && context.categoryId === item.categoryId) {
    score += 15;
    reasons.push("same_category");
  }

  const brandScore = calculateFieldMatchScore(candidate.brand, item.brand, 10);
  score += brandScore;
  if (brandScore >= 10) reasons.push("same_brand");

  const seriesScore = calculateFieldMatchScore(candidate.series, item.series, 15);
  score += seriesScore;
  if (seriesScore >= 15) reasons.push("same_series");

  const modelNoScore = calculateFieldMatchScore(candidate.modelNo, item.modelNo, 20);
  score += modelNoScore;
  if (modelNoScore >= 20) reasons.push("same_model_no");

  if (context.imageHash && item.imageHash) {
    const distance = calculateHashDistance(context.imageHash, item.imageHash);
    if (distance <= 6) {
      score += 25;
      reasons.push("image_hash_similar");
    } else if (distance <= 12) {
      score += 18;
      reasons.push("image_hash_close");
    } else if (distance <= 20) {
      score += 10;
      reasons.push("image_hash_partial");
    }
  }

  if (candidate.year && item.year && candidate.year === item.year) {
    score += 5;
    reasons.push("same_year");
  }

  const candidateTags = new Set(candidate.tags.map((tag) => tag.toLowerCase()));
  const matchedTags = (item.tags ?? []).filter((tag) => candidateTags.has(tag.toLowerCase()));
  if (matchedTags.length) reasons.push("shared_tags");

  const cappedScore = Math.min(100, score);
  return {
    score: cappedScore,
    level: aiMatchLevel(cappedScore),
    reasons: reasons.length ? reasons : ["no_strong_match"],
  };
}
