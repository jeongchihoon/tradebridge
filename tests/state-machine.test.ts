import { describe, expect, it } from "vitest";
import { assertTransition, canTransition, MEETING_TRANSITIONS } from "@/features/meetings/state-machine";

describe("meeting state machine", () => {
  it("allows the normal flow", () => {
    expect(canTransition("REQUESTED", "ACCEPTED")).toBe(true);
    expect(canTransition("ACCEPTED", "SCHEDULED")).toBe(true);
    expect(canTransition("SCHEDULED", "IN_PROGRESS")).toBe(true);
    expect(canTransition("IN_PROGRESS", "COMPLETED")).toBe(true);
  });
  it("rejects illegal transitions", () => {
    expect(() => assertTransition("REQUESTED", "COMPLETED")).toThrow(/cannot move/);
    expect(() => assertTransition("COMPLETED", "SCHEDULED")).toThrow();
    expect(() => assertTransition("DECLINED", "ACCEPTED")).toThrow();
  });
  it("has no exits from terminal states", () => {
    for (const s of ["DECLINED", "COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED"] as const) expect(MEETING_TRANSITIONS[s]).toEqual([]);
  });
});
