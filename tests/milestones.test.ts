import { describe, expect, it } from "vitest";
import {
  MILESTONE_DAYS, nextUnseenMilestone, reachedIds, reachedMilestones,
} from "@/lib/milestones";

describe("milestones", () => {
  it("thresholds", () => {
    expect(MILESTONE_DAYS).toEqual([7, 30, 60, 100, 200, 365]);
  });

  it("nothing below 7", () => {
    expect(reachedMilestones(6, 6)).toEqual([]);
    expect(nextUnseenMilestone(6, 6, [])).toBeNull();
  });

  it("ids and copy", () => {
    expect(reachedMilestones(7, 0)).toEqual([
      { id: "streak-7", kind: "streak", n: 7, emoji: "🌿", text: "7 days of showing up" },
    ]);
    expect(reachedMilestones(0, 30).map((m) => m.id)).toEqual(["locked-7", "locked-30"]);
    expect(reachedMilestones(0, 30)[1]).toMatchObject({ emoji: "💪🏼", text: "30 days locked in" });
  });

  it("returns the highest unseen and respects seen", () => {
    expect(nextUnseenMilestone(7, 0, [])?.id).toBe("streak-7");
    expect(nextUnseenMilestone(7, 0, ["streak-7"])).toBeNull();
    expect(nextUnseenMilestone(65, 8, [])?.id).toBe("streak-60");
    expect(nextUnseenMilestone(65, 8, ["streak-60"])?.id).toBe("streak-30");
    expect(nextUnseenMilestone(30, 30, [])?.id).toBe("locked-30");
  });

  it("reachedIds lets callers mark everything seen at once", () => {
    const ids = reachedIds(65, 8);
    expect(ids).toEqual(["streak-7", "locked-7", "streak-30", "streak-60"]);
    expect(nextUnseenMilestone(65, 8, ids)).toBeNull();
    expect(nextUnseenMilestone(100, 8, ids)?.id).toBe("streak-100");
  });
});
