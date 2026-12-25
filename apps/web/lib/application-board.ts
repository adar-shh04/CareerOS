import type { ApplicationStatus, TrackedApplication } from "./api";

export const STAGE_LABELS: Record<ApplicationStatus, string> = {
  saved: "Saved",
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const ACTIVE_STAGES = ["saved", "applied", "screening", "interview", "offer"] as const;
export const CLOSED_STAGES = ["rejected", "withdrawn"] as const;

/** Application ids per column, top card first. */
export type BoardColumns = Record<ApplicationStatus, string[]>;

/** Same order as the API: cards not placed by hand first, newest change first. */
function compareCards(a: TrackedApplication, b: TrackedApplication): number {
  return (
    (a.boardPosition ?? -1) - (b.boardPosition ?? -1) ||
    Date.parse(b.updatedAt) - Date.parse(a.updatedAt) ||
    (a.id < b.id ? -1 : 1)
  );
}

export function toColumns(apps: TrackedApplication[]): BoardColumns {
  const columns: BoardColumns = {
    saved: [],
    applied: [],
    screening: [],
    interview: [],
    offer: [],
    rejected: [],
    withdrawn: [],
  };
  for (const app of [...apps].sort(compareCards)) columns[app.status].push(app.id);
  return columns;
}

/** The list after dropping a card: what the API will store, applied right away. */
export function placeCard(
  apps: TrackedApplication[],
  id: string,
  status: ApplicationStatus,
  beforeId: string | null,
): TrackedApplication[] {
  const ids = toColumns(apps)[status].filter((other) => other !== id);
  const index = beforeId ? ids.indexOf(beforeId) : -1;
  ids.splice(index === -1 ? ids.length : index, 0, id);

  return apps.map((app) => {
    const position = ids.indexOf(app.id);
    return position === -1 ? app : { ...app, status, boardPosition: position };
  });
}
