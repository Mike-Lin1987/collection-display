import { describe, expect, it } from "vitest";
import { getOwnedCheckVerdict } from "./ownedCheck";

describe("AI owned collection verdict", () => {
  it("marks a high score match as already owned", () => {
    const verdict = getOwnedCheckVerdict([
      {
        candidateIndex: 0,
        candidateName: "Pikachu plush",
        matches: [{ score: 94, level: "high", reasons: ["name_similar"], item: { id: "item-1" } }],
      },
    ]);

    expect(verdict.status).toBe("already_owned");
    expect(verdict.bestScore).toBe(94);
    expect(verdict.bestItemId).toBe("item-1");
  });

  it("returns no_match when every candidate has no useful owned match", () => {
    const verdict = getOwnedCheckVerdict([
      {
        candidateIndex: 0,
        candidateName: "Unknown item",
        matches: [{ score: 28, level: "new", reasons: ["no_strong_match"], item: { id: "item-2" } }],
      },
    ]);

    expect(verdict.status).toBe("no_match");
    expect(verdict.bestScore).toBe(28);
    expect(verdict.bestItemId).toBeNull();
  });
});
