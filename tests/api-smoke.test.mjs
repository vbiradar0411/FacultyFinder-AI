import assert from "node:assert/strict";
import test from "node:test";

const baseUrl = process.env.TEST_BASE_URL;

test("frontend responds successfully", { skip: !baseUrl }, async () => {
  const response = await fetch(new URL("/", baseUrl));
  assert.equal(response.status, 200);
});

test("protected API endpoints reject unauthenticated requests", { skip: !baseUrl }, async () => {
  const paths = [
    "/api/campus/buildings",
    "/api/campus/rooms",
    "/api/faculty/availability",
    "/api/admin/faculty/verification",
    "/api/admin/faculty/reports",
    "/api/student/queries",
  ];

  for (const path of paths) {
    const response = await fetch(new URL(path, baseUrl));
    assert.equal(response.status, 401, `${path} should require authentication`);
    const payload = await response.json();
    assert.equal(payload.error?.code, "unauthenticated");
  }
});
