export type OwnedCheckMatch = {
  score: number;
  level: "high" | "possible" | "low" | "new";
  reasons: string[];
  item: {
    id: string;
    name?: string;
    mainImageUrl?: string | null;
  };
};

export type OwnedCheckMatchGroup = {
  candidateIndex: number;
  candidateName: string;
  matches: OwnedCheckMatch[];
};

export type OwnedCheckVerdict = {
  status: "already_owned" | "needs_review" | "weak_match" | "no_match";
  bestScore: number;
  bestItemId: string | null;
  bestCandidateName: string | null;
};

export function getBestOwnedMatch(groups: OwnedCheckMatchGroup[]) {
  return groups
    .flatMap((group) =>
      group.matches.map((match) => ({
        ...match,
        candidateName: group.candidateName,
      })),
    )
    .sort((a, b) => b.score - a.score)[0];
}

export function getOwnedCheckVerdict(groups: OwnedCheckMatchGroup[]): OwnedCheckVerdict {
  const best = getBestOwnedMatch(groups);
  const bestScore = best?.score ?? 0;

  if (!best) {
    return {
      status: "no_match",
      bestScore: 0,
      bestItemId: null,
      bestCandidateName: null,
    };
  }

  let status: OwnedCheckVerdict["status"] = "no_match";
  if (bestScore >= 90) status = "already_owned";
  else if (bestScore >= 70) status = "needs_review";
  else if (bestScore >= 50) status = "weak_match";

  return {
    status,
    bestScore,
    bestItemId: status === "no_match" ? null : best.item.id,
    bestCandidateName: best.candidateName,
  };
}
