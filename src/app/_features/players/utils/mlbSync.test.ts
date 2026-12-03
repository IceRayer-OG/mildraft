import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  MLB_TEAM_SLUGS,
  parsePositions,
} from "~/app/_features/players/utils/mlbSync";

describe("MLB prospect sync utilities", () => {
  it("contains all 30 MLB organization slugs", () => {
    assert.equal(Object.keys(MLB_TEAM_SLUGS).length, 30);
    assert.equal(MLB_TEAM_SLUGS.dodgers, "Los Angeles Dodgers");
    assert.equal(MLB_TEAM_SLUGS.giants, "San Francisco Giants");
  });

  it("maps outfield sub-positions (CF, LF, RF) to deduplicated OF", () => {
    assert.deepEqual(parsePositions("CF/LF/RF"), ["OF"]);
    assert.deepEqual(parsePositions("CF, 1B"), ["OF", "1B"]);
  });

  it("resolves generic pitcher P using throwing arm", () => {
    assert.deepEqual(parsePositions("P", "L"), ["LHP"]);
    assert.deepEqual(parsePositions("P", "R"), ["RHP"]);
    assert.deepEqual(parsePositions("LHP", "R"), ["LHP"]);
  });

  it("preserves two-way player positions", () => {
    assert.deepEqual(parsePositions("RHP/DH", "R"), ["RHP", "DH"]);
    assert.deepEqual(parsePositions("SS/2B/3B"), ["SS", "2B", "3B"]);
  });

  it("falls back to pitcher handedness when rawPos has no recognized tokens", () => {
    assert.deepEqual(parsePositions("", "L"), ["LHP"]);
    assert.deepEqual(parsePositions("UNKNOWN", "R"), ["RHP"]);
  });
});
