export const MILESTONE_DAYS = [7, 30, 60, 100, 200, 365];

export interface Milestone {
  id: string;
  kind: "streak" | "locked";
  n: number;
  emoji: string;
  text: string;
}

export function streakMilestone(n: number): Milestone {
  return { id: `streak-${n}`, kind: "streak", n, emoji: "🌿", text: `${n} days of showing up` };
}

export function lockedMilestone(n: number): Milestone {
  return { id: `locked-${n}`, kind: "locked", n, emoji: "💪🏼", text: `${n} days locked in` };
}

/** All milestones reached, in ascending order of n (streak before locked on ties). */
export function reachedMilestones(streak: number, lockedIn: number): Milestone[] {
  const out: Milestone[] = [];
  for (const n of MILESTONE_DAYS) {
    if (streak >= n) out.push(streakMilestone(n));
    if (lockedIn >= n) out.push(lockedMilestone(n));
  }
  return out;
}

/** Ids of every reached milestone, so a caller can mark them all seen at once. */
export function reachedIds(streak: number, lockedIn: number): string[] {
  return reachedMilestones(streak, lockedIn).map((m) => m.id);
}

/**
 * The most meaningful reached-but-unseen milestone: highest n wins; on a tie
 * the locked-in track wins (it's the rarer achievement). Callers should then
 * mark all `reachedIds` seen so lower ones don't trickle out one per day.
 */
export function nextUnseenMilestone(
  streak: number,
  lockedIn: number,
  seen: string[],
): Milestone | null {
  const seenSet = new Set(seen);
  const unseen = reachedMilestones(streak, lockedIn).filter((m) => !seenSet.has(m.id));
  return unseen.length > 0 ? (unseen[unseen.length - 1] ?? null) : null;
}
