import "server-only";

import { getDb } from "@/lib/db";
import { toItemView } from "@/lib/items";
import { scoreOwnedItemMatch, type AiOwnedMatchContext } from "./scoring";
import { type AiRecognitionCandidate } from "./schemas";

const matchInclude = {
  category: true,
  images: { orderBy: { sortOrder: "asc" as const } },
  duplicateOfItem: {
    select: { id: true, name: true, mainImageUrl: true },
  },
  itemTags: {
    include: { tag: true },
  },
};

export async function matchOwnedItems(
  candidate: AiRecognitionCandidate,
  context: AiOwnedMatchContext = {},
) {
  const items = await getDb().item.findMany({
    where: context.categoryId ? { categoryId: context.categoryId } : undefined,
    orderBy: { createdAt: "desc" },
    include: matchInclude,
    take: 200,
  });

  return items
    .map((item) => {
      const itemView = toItemView(item);
      const match = scoreOwnedItemMatch(candidate, itemView, context);
      return {
        item: itemView,
        score: match.score,
        level: match.level,
        reasons: match.reasons,
      };
    })
    .filter((match) => match.score >= 30)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}
