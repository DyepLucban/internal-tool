import { describe, expect, it } from "vitest";
import { computeHealth, type Health } from "./health";

// Deterministic "today": 2026-12-01 local.
const TODAY = new Date(2026, 11, 1);

function project(overrides: { status?: string | null; deadline?: string | null } = {}) {
  return { status: "in_progress", deadline: null, ...overrides };
}

function milestone(overrides: { due_date?: string | null; completed_at?: string | null } = {}) {
  return { due_date: null, completed_at: null, ...overrides };
}

function lastEventDaysAgo(days: number | null): string | null {
  if (days === null) return null;
  return new Date(2026, 11, 1 - days, 9, 0, 0).toISOString();
}

describe("computeHealth", () => {
  it("returns completed when status is completed, even if the deadline passed", () => {
    const result = computeHealth(
      project({ status: "completed", deadline: "2026-11-16" }),
      [milestone({ due_date: "2026-11-10", completed_at: "2026-11-02T08:00:00Z" })],
      lastEventDaysAgo(12),
      TODAY,
    );
    expect(result.health).toBe("completed");
    expect(result.completed).toBe(true);
    expect(result.paused).toBe(false);
    expect(result.critical).toBe(false);
    expect(result.at_risk).toBe(false);
    expect(result.on_track).toBe(false);
  });

  it("returns paused when status is on_hold, even if the deadline passed", () => {
    const result = computeHealth(
      project({ status: "on_hold", deadline: "2026-11-30" }),
      [milestone({ due_date: "2026-11-20", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("paused");
    expect(result.paused).toBe(true);
  });

  it("returns critical when the deadline is before today", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-11-30" }),
      [milestone({ due_date: "2026-12-20", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("critical");
    expect(result.critical).toBe(true);
  });

  it("does not return critical when the deadline is today", () => {
    const milestones = [
      milestone({ due_date: "2026-11-21", completed_at: "2026-11-20T08:00:00Z" }),
      milestone({ due_date: "2026-11-22", completed_at: "2026-11-21T08:00:00Z" }),
      milestone({ due_date: "2026-11-23", completed_at: "2026-11-22T08:00:00Z" }),
      milestone({ due_date: "2026-11-24", completed_at: "2026-11-23T08:00:00Z" }),
      milestone({ due_date: "2026-12-20", completed_at: null }),
    ];
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-01" }),
      milestones,
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });

  it("returns critical when an incomplete milestone is overdue by more than 7 days", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-11-20", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("critical");
  });

  it("returns critical when an incomplete milestone is overdue by exactly 8 days", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-11-23", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("critical");
  });

  it("returns at_risk when an incomplete milestone is overdue by exactly 7 days", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-11-24", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("at_risk");
    expect(result.at_risk).toBe(true);
    expect(result.critical).toBe(false);
  });

  it("returns at_risk when an incomplete milestone is overdue by 1 day", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-11-30", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("at_risk");
  });

  it("does not treat a milestone due today as overdue", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-12-01", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });

  it("skips milestone rules when there are no milestones and is not critical for a future deadline", () => {
    const result = computeHealth(project({ status: "planning", deadline: "2026-12-30" }), [], lastEventDaysAgo(2), TODAY);
    expect(result.health).toBe("on_track");
  });

  it("returns critical for a past deadline even with zero milestones (deadline rule still applies)", () => {
    const result = computeHealth(project({ status: "planning", deadline: "2026-11-30" }), [], lastEventDaysAgo(2), TODAY);
    expect(result.health).toBe("critical");
  });

  it("does not apply the deadline/progress rule when progress is null (zero milestones)", () => {
    const result = computeHealth(
      project({ status: "planning", deadline: "2026-12-03" }),
      [],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });

  it("returns at_risk when the deadline is within 7 days and progress is below 80%", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-05" }),
      [
        milestone({ due_date: "2026-12-20", completed_at: "2026-11-20T08:00:00Z" }),
        milestone({ due_date: "2026-12-22", completed_at: null }),
      ],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("at_risk");
  });

  it("returns at_risk when the deadline is exactly 7 days away and progress is below 80%", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-08" }),
      [milestone({ due_date: "2026-12-20", completed_at: null })],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("at_risk");
  });

  it("does not return at_risk via deadline when progress is exactly 80%", () => {
    const milestones = [
      milestone({ due_date: "2026-11-20", completed_at: "2026-11-20T08:00:00Z" }),
      milestone({ due_date: "2026-11-21", completed_at: "2026-11-21T08:00:00Z" }),
      milestone({ due_date: "2026-11-22", completed_at: "2026-11-22T08:00:00Z" }),
      milestone({ due_date: "2026-11-23", completed_at: "2026-11-23T08:00:00Z" }),
      milestone({ due_date: "2026-12-20", completed_at: null }),
    ];
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-08" }),
      milestones,
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });

  it("does not return at_risk via deadline when it is beyond 7 days and progress is low", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-09" }),
      [
        milestone({ due_date: "2026-12-20", completed_at: null }),
        milestone({ due_date: "2026-12-22", completed_at: null }),
      ],
      lastEventDaysAgo(2),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });

  it("returns at_risk when there is no status event", () => {
    const result = computeHealth(project(), [milestone({ due_date: "2026-12-20", completed_at: null })], null, TODAY);
    expect(result.health).toBe("at_risk");
  });

  it("returns at_risk when the last status update is more than 14 days old", () => {
    const result = computeHealth(project(), [milestone({ due_date: "2026-12-20", completed_at: null })], lastEventDaysAgo(15), TODAY);
    expect(result.health).toBe("at_risk");
  });

  it("does not return at_risk when the last status update is exactly 14 days old", () => {
    const result = computeHealth(project(), [milestone({ due_date: "2026-12-20", completed_at: null })], lastEventDaysAgo(14), TODAY);
    expect(result.health).toBe("on_track");
  });

  it("returns on_track when the last status update is recent and everything else is fine", () => {
    const result = computeHealth(
      project({ status: "in_progress", deadline: "2026-12-15" }),
      [milestone({ due_date: "2026-12-20", completed_at: null })],
      lastEventDaysAgo(3),
      TODAY,
    );
    expect(result.health).toBe("on_track");
  });
});
