import assert from "node:assert/strict";
import test from "node:test";
import {
  excludeDuplicateEmails,
  parseCsvRecords,
  validateFacultyCsvRow,
} from "../lib/validation/faculty-csv.ts";

test("CSV parser supports quoted delimiters and embedded newlines", () => {
  const parsed = parseCsvRecords(
    'email,full_name,department_slug,title,bio\r\n' +
      'faculty@example.edu,"Faculty, Example",computer-science,Professor,"Line one\nLine two"\r\n'
  );

  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.rows[1].line, 2);
  assert.deepEqual(parsed.rows[1].values, [
    "faculty@example.edu",
    "Faculty, Example",
    "computer-science",
    "Professor",
    "Line one\nLine two",
  ]);
});

test("CSV parser reports an unclosed quoted field", () => {
  const parsed = parseCsvRecords('email,full_name\n"faculty@example.edu,Faculty\n');

  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.errors[0].message, /Unclosed quoted field/);
});

test("CSV row validation rejects invalid URLs and duplicate expertise", () => {
  const invalid = validateFacultyCsvRow(
    ["email", "full_name", "department_slug", "title", "website_url", "expertise"],
    {
      line: 2,
      values: [
        "faculty@example.edu",
        "Faculty Example",
        "computer-science",
        "Professor",
        "javascript:alert(1)",
        "AI; ai",
      ],
    }
  );

  assert.equal("errors" in invalid, true);
  if ("errors" in invalid) {
    assert.ok(invalid.errors.some((message) => message.includes("HTTP or HTTPS")));
    assert.ok(invalid.errors.some((message) => message.includes("duplicate items")));
  }
});

test("duplicate email detection is case-insensitive and reports the later row", () => {
  const result = excludeDuplicateEmails([
    { email: "faculty@example.edu", line: 2 },
    { email: "FACULTY@example.edu", line: 3 },
  ]);

  assert.equal(result.uniqueRows.length, 1);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].line, 3);
  assert.match(result.errors[0].errors[0], /first occurrence is on line 2/);
});
