import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HealthBadge } from "./HealthBadge";
import { HEALTH_LABELS } from "../lib/health";
import type { Health } from "../lib/health";

describe("HealthBadge", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the critical label for a critical project", () => {
    render(<HealthBadge health="critical" />);
    expect(screen.getByText("Critical")).toBeTruthy();
  });

  it("renders the on track label for a healthy project", () => {
    render(<HealthBadge health="on_track" />);
    expect(screen.getByText("On track")).toBeTruthy();
  });

  it("renders a human-readable label for every health value", () => {
    for (const health of Object.keys(HEALTH_LABELS) as Health[]) {
      const { unmount } = render(<HealthBadge health={health} />);
      expect(screen.getByText(HEALTH_LABELS[health])).toBeTruthy();
      unmount();
    }
  });
});
