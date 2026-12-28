import type { CollaborationStatus } from "./enums";

export const TERMINAL_COLLABORATION_STATUSES: readonly CollaborationStatus[] = [
  "BREACHED",
  "COMPLETED",
  "REJECTED",
  "RELEASED"
] as const;

/**
 * Single source of truth for allowed Collaboration state machine transitions.
 * Only `collaboration.service.ts` mutates `Collaboration.status` using this map.
 */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<CollaborationStatus, readonly CollaborationStatus[]>
> = {
  APPLIED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["DRAFT_SUBMITTED", "RELEASED"],
  DRAFT_SUBMITTED: ["CHANGES_REQUESTED", "APPROVED_TO_POST"],
  CHANGES_REQUESTED: ["DRAFT_SUBMITTED"],
  APPROVED_TO_POST: ["LIVE_MONITORING"],
  LIVE_MONITORING: ["BREACHED", "COMPLETED"],
  BREACHED: [],
  COMPLETED: [],
  REJECTED: [],
  RELEASED: []
} as const;

export function isTerminalStatus(status: CollaborationStatus): boolean {
  return TERMINAL_COLLABORATION_STATUSES.includes(status);
}

export function canTransition(
  from: CollaborationStatus,
  to: CollaborationStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidTransition(
  from: CollaborationStatus,
  to: CollaborationStatus
): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid collaboration status transition: ${from} -> ${to}`);
  }
}

/** Creator-friendly UI milestone labels matching FRONTEND_PRD.md / Verve.md §12.1. */
export const CREATOR_MILESTONE_LABELS: Readonly<Record<CollaborationStatus, string>> = {
  APPLIED: "Applied",
  ACCEPTED: "Draft in review",
  DRAFT_SUBMITTED: "Draft in review",
  CHANGES_REQUESTED: "Draft in review",
  APPROVED_TO_POST: "Approved to post",
  LIVE_MONITORING: "Live verification active",
  BREACHED: "Compliance breach",
  COMPLETED: "Payout unlocked",
  REJECTED: "Not selected",
  RELEASED: "Slot released"
} as const;
