import assert from "node:assert/strict";
import test from "node:test";
import { normalizePresence } from "../lib/services/presence-status.ts";

const now = Date.parse("2026-12-09T12:00:00.000Z");
const facultyProfileId = "11111111-1111-4111-8111-111111111111";

test("expired presence is normalized to unknown without a location", () => {
  const result = normalizePresence(
    facultyProfileId,
    {
      status: "present",
      location: "Building A",
      checked_in_at: "2026-12-09T11:00:00.000Z",
      expires_at: "2026-12-09T11:59:59.000Z",
    },
    "unconfigured",
    now
  );

  assert.equal(result.status, "unknown");
  assert.equal(result.location, null);
  assert.equal(result.checked_in_at, null);
  assert.equal(result.expired, true);
});

test("active presence retains its status and location", () => {
  const result = normalizePresence(
    facultyProfileId,
    {
      status: "present",
      location: "Building A",
      checked_in_at: "2026-12-09T11:00:00.000Z",
      expires_at: "2026-12-09T12:00:01.000Z",
    },
    "mock",
    now
  );

  assert.equal(result.status, "present");
  assert.equal(result.location, "Building A");
  assert.equal(result.expired, false);
});
