import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { calculateDeadline, getEffectiveStartTime } from "~/lib/date-utils";

describe("draft timer date-utils", () => {
  const LA_TZ = "America/Los_Angeles";

  it("keeps start time unchanged when outside the overnight pause window", () => {
    // 2026-07-15 18:00:00 UTC -> 11:00 AM PDT (pause 22:00 -> 08:00)
    const start = new Date("2026-07-15T18:00:00.000Z");
    const effective = getEffectiveStartTime(start, 22, 8, LA_TZ);
    assert.equal(effective.toISOString(), start.toISOString());
  });

  it("advances start time to tomorrow's resume hour when triggered after pauseHour", () => {
    // 2026-07-16 05:30:00 UTC -> 2026-07-15 22:30:00 PDT (inside 22:00 -> 08:00 pause)
    const start = new Date("2026-07-16T05:30:00.000Z");
    const effective = getEffectiveStartTime(start, 22, 8, LA_TZ);
    // Should resume 2026-07-16 08:00:00 PDT -> 2026-07-16 15:00:00 UTC
    assert.equal(effective.toISOString(), "2026-07-16T15:00:00.000Z");
  });

  it("advances start time to same-day resume hour when triggered after midnight before resumeHour", () => {
    // 2026-07-16 10:15:00 UTC -> 2026-07-16 03:15:00 PDT
    const start = new Date("2026-07-16T10:15:00.000Z");
    const effective = getEffectiveStartTime(start, 22, 8, LA_TZ);
    // Should resume 2026-07-16 08:00:00 PDT -> 2026-07-16 15:00:00 UTC
    assert.equal(effective.toISOString(), "2026-07-16T15:00:00.000Z");
  });

  it("adds exact duration when deadline stays outside the pause window", () => {
    // 11:00 AM PDT + 4h = 3:00 PM PDT
    const start = new Date("2026-07-15T18:00:00.000Z");
    const deadline = calculateDeadline(start, 4, 22, 8, LA_TZ);
    assert.equal(deadline.toISOString(), "2026-07-15T22:00:00.000Z");
  });

  it("carries overflow hours across an overnight pause window", () => {
    // 2026-07-16 03:30:00 UTC -> 2026-07-15 20:30:00 PDT (8:30 PM PDT)
    // + 4 hours raw = 00:30 AM PDT (2h30m past 22:00 pause start)
    // Resume at 08:00 AM PDT + 2h30m = 10:30 AM PDT -> 17:30 UTC
    const start = new Date("2026-07-16T03:30:00.000Z");
    const deadline = calculateDeadline(start, 4, 22, 8, LA_TZ);
    assert.equal(deadline.toISOString(), "2026-07-16T17:30:00.000Z");
  });
});
