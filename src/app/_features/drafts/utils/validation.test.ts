import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  autoDraftSettingsInputSchema,
  buildStagedDraftPicks,
  playerActionInputSchema,
  reorderQueueSchema,
  writeInPlayerInputSchema,
} from "~/app/_features/drafts/utils/draft";
import {
  draftSettingsSchema,
  leagueSettingsSchema,
} from "~/app/_features/leagues/utils/settings";
import { createPostSchema } from "~/app/_features/posts/utils/posts";
import { teamSettingsSchema } from "~/app/_features/team/utils/team";

describe("Server Action Zod boundary schemas", () => {
  it("validates and trims write-in player names", () => {
    assert.equal(writeInPlayerInputSchema.parse("  Roki Sasaki  "), "Roki Sasaki");
    assert.equal(writeInPlayerInputSchema.safeParse("A").success, false);
    assert.equal(writeInPlayerInputSchema.safeParse("   ").success, false);
  });

  it("validates player selection and queue reorder payloads", () => {
    assert.equal(
      playerActionInputSchema.safeParse({ id: 42, playerName: "Roman Anthony" })
        .success,
      true,
    );
    assert.equal(
      playerActionInputSchema.safeParse({ id: -1, playerName: "Invalid" })
        .success,
      false,
    );
    assert.equal(
      reorderQueueSchema.safeParse([
        { playerId: 10, rank: 0 },
        { playerId: 15, rank: 1 },
      ]).success,
      true,
    );
    assert.equal(
      autoDraftSettingsInputSchema.safeParse({
        enabled: true,
        mode: "safety_net",
      }).success,
      true,
    );
  });

  it("rejects invalid IANA timezones and invalid pick durations in league/draft settings", () => {
    assert.equal(
      leagueSettingsSchema.safeParse({
        name: "Silicon Valley Baseball",
        abbreviation: "SVBB",
        timezone: "America/Los_Angeles",
      }).success,
      true,
    );
    assert.equal(
      leagueSettingsSchema.safeParse({
        name: "Silicon Valley Baseball",
        abbreviation: "SVBB",
        timezone: "Mars/Olympus_Mons",
      }).success,
      false,
    );

    assert.equal(
      draftSettingsSchema.safeParse({
        draftEnabled: true,
        snakeDraft: false,
        draftStart: new Date("2027-03-01"),
        draftTime: "19:00",
        pickDuration: 4,
        draftPauseEnabled: true,
        draftPauseStartTime: "22:00",
        draftPauseEndTime: "08:00",
      }).success,
      true,
    );
    assert.equal(
      draftSettingsSchema.safeParse({
        draftEnabled: true,
        snakeDraft: false,
        draftStart: new Date("invalid"),
        draftTime: "19:00",
        pickDuration: 0,
        draftPauseEnabled: false,
        draftPauseStartTime: "22:00",
        draftPauseEndTime: "08:00",
      }).success,
      false,
    );
  });

  it("validates post and team settings schemas", () => {
    assert.equal(
      createPostSchema.safeParse({ title: "Welcome", body: "Draft starts soon!" })
        .success,
      true,
    );
    assert.equal(
      createPostSchema.safeParse({ title: "   ", body: "" }).success,
      false,
    );

    assert.equal(
      teamSettingsSchema.safeParse({
        teamName: "Slump Busters",
        teamAbbreviation: "SBS",
        autoDraftEnabled: false,
        autoDraftMode: "instant",
      }).success,
      true,
    );
  });

  it("builds linear and snake draft picks with unequal per-team pick counts", () => {
    const slots = [
      { teamId: 1, slotNumber: 1, pickCount: 2 },
      { teamId: 2, slotNumber: 2, pickCount: null },
      { teamId: 3, slotNumber: 3, pickCount: 4 },
    ];

    const linear = buildStagedDraftPicks({
      slots,
      defaultRounds: 3,
      snakeDraft: false,
    });
    assert.deepEqual(
      linear.map((p) => ({ n: p.pickNumber, r: p.round, t: p.teamId })),
      [
        { n: 1, r: 1, t: 1 },
        { n: 2, r: 1, t: 2 },
        { n: 3, r: 1, t: 3 },
        { n: 4, r: 2, t: 1 },
        { n: 5, r: 2, t: 2 },
        { n: 6, r: 2, t: 3 },
        { n: 7, r: 3, t: 2 },
        { n: 8, r: 3, t: 3 },
        { n: 9, r: 4, t: 3 },
      ],
    );

    const snake = buildStagedDraftPicks({
      slots,
      defaultRounds: 3,
      snakeDraft: true,
    });
    assert.deepEqual(
      snake.map((p) => ({ n: p.pickNumber, r: p.round, t: p.teamId })),
      [
        { n: 1, r: 1, t: 1 },
        { n: 2, r: 1, t: 2 },
        { n: 3, r: 1, t: 3 },
        { n: 4, r: 2, t: 3 },
        { n: 5, r: 2, t: 2 },
        { n: 6, r: 2, t: 1 },
        { n: 7, r: 3, t: 2 },
        { n: 8, r: 3, t: 3 },
        { n: 9, r: 4, t: 3 },
      ],
    );
  });
});
