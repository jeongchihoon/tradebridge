import type { MeetingStatus } from "@/types/domain";
import { AppError } from "@/lib/errors";

/** Allowed meeting status transitions. Anything not listed is rejected. */
export const MEETING_TRANSITIONS: Record<MeetingStatus, MeetingStatus[]> = {
  REQUESTED: ["ACCEPTED", "DECLINED", "RESCHEDULE_REQUESTED", "CANCELLED", "EXPIRED"],
  RESCHEDULE_REQUESTED: ["ACCEPTED", "RESCHEDULE_REQUESTED", "DECLINED", "CANCELLED", "EXPIRED"],
  ACCEPTED: ["SCHEDULED", "RESCHEDULE_REQUESTED", "CANCELLED"],
  SCHEDULED: ["IN_PROGRESS", "RESCHEDULE_REQUESTED", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED", "NO_SHOW"],
  DECLINED: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  EXPIRED: [],
};

export const TERMINAL_STATUSES: MeetingStatus[] = ["DECLINED", "COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED"];
export const PENDING_RESPONSE: MeetingStatus[] = ["REQUESTED", "RESCHEDULE_REQUESTED"];
export const UPCOMING: MeetingStatus[] = ["ACCEPTED", "SCHEDULED", "IN_PROGRESS"];

export function canTransition(from: MeetingStatus, to: MeetingStatus) {
  return MEETING_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: MeetingStatus, to: MeetingStatus) {
  if (!canTransition(from, to)) {
    throw new AppError("INVALID_TRANSITION", `Meeting cannot move from ${from} to ${to}`, { from, to });
  }
}

export type MeetingAction = "accept" | "decline" | "propose" | "confirm" | "cancel" | "start" | "complete" | "noShow";

export const ACTION_TARGET: Record<MeetingAction, MeetingStatus> = {
  accept: "ACCEPTED",
  decline: "DECLINED",
  propose: "RESCHEDULE_REQUESTED",
  confirm: "SCHEDULED",
  cancel: "CANCELLED",
  start: "IN_PROGRESS",
  complete: "COMPLETED",
  noShow: "NO_SHOW",
};
