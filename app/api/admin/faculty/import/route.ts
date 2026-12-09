import { authorizeRequest } from "@/lib/auth/authorization";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { apiError, apiSuccess, readJsonObject } from "@/lib/http/json";
import {
  excludeDuplicateEmails,
  parseCsvRecords,
  validateFacultyCsvRow,
  type FacultyImportRow,
} from "@/lib/validation/faculty-csv";

const requiredHeaders = ["email", "full_name", "department_slug", "title"];
const allowedHeaders = new Set([
  ...requiredHeaders,
  "bio",
  "office_location",
  "website_url",
  "expertise",
]);
const maximumCsvLength = 1_000_000;
const maximumRows = 500;
const usersPerPage = 1000;

type ImportIssue = { line: number; email?: string; errors: string[] };

async function removeInvitedAccount(
  adminClient: ReturnType<typeof createSupabaseAdminClient>,
  userId: string
): Promise<string | null> {
  const { error } = await adminClient.auth.admin.deleteUser(userId);
  return error ? `The invited account could not be removed: ${error.message}` : null;
}

export async function POST(request: Request) {
  const authorization = await authorizeRequest(["admin"]);
  if (!authorization.ok) return authorization.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  if (
    Object.keys(parsed.body).some((key) => !["csv", "mode"].includes(key)) ||
    typeof parsed.body.csv !== "string" ||
    !["preview", "import"].includes(String(parsed.body.mode))
  ) {
    return apiError(
      'Provide only "csv" and mode ("preview" or "import").',
      400,
      "invalid_import"
    );
  }

  const csv = parsed.body.csv;
  const mode = parsed.body.mode;
  if (csv.length > maximumCsvLength) {
    return apiError("CSV must be no larger than 1 MB.", 413, "csv_too_large");
  }

  const csvResult = parseCsvRecords(csv.replace(/^\uFEFF/, ""));
  if (!csvResult.ok) {
    return apiSuccess({ mode, valid_rows: [], errors: csvResult.errors });
  }
  if (csvResult.rows.length < 2) {
    return apiError("CSV must contain a header and at least one data row.", 400, "empty_csv");
  }
  if (csvResult.rows.length - 1 > maximumRows) {
    return apiError(`CSV may contain at most ${maximumRows} data rows.`, 400, "too_many_rows");
  }

  const headers = csvResult.rows[0].values.map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim().toLowerCase()
  );
  if (
    new Set(headers).size !== headers.length ||
    requiredHeaders.some((header) => !headers.includes(header)) ||
    headers.some((header) => !allowedHeaders.has(header))
  ) {
    return apiError(
      `CSV headers must include ${requiredHeaders.join(", ")} and may also include bio, office_location, website_url, and expertise.`,
      400,
      "invalid_csv_headers"
    );
  }

  const rows: FacultyImportRow[] = [];
  const errors: ImportIssue[] = [];

  for (const record of csvResult.rows.slice(1)) {
    const validated = validateFacultyCsvRow(headers, record);
    if ("errors" in validated) {
      errors.push({ line: record.line, errors: validated.errors });
      continue;
    }
    rows.push(validated.row);
  }
  const deduplicated = excludeDuplicateEmails(rows);
  errors.push(...deduplicated.errors);

  const adminClient = createSupabaseAdminClient();
  const knownEmails = new Set<string>();
  for (let page = 1; ; page += 1) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: usersPerPage,
    });
    if (error) {
      return apiError("Could not check for existing accounts.", 500, "account_lookup_failed");
    }
    for (const user of data.users) {
      if (user.email) knownEmails.add(user.email.toLowerCase());
    }
    if (data.users.length < usersPerPage) break;
  }

  const departmentSlugs = new Set<string>();
  const { data: departments, error: departmentsError } = await authorization.actor.supabase
    .from("departments")
    .select("slug");
  if (departmentsError) {
    return apiError("Could not load departments for CSV validation.", 500, "department_lookup_failed");
  }
  for (const department of departments) departmentSlugs.add(department.slug);

  const validRows: FacultyImportRow[] = [];
  for (const row of deduplicated.uniqueRows) {
    if (knownEmails.has(row.email)) {
      errors.push({
        line: row.line,
        email: row.email,
        errors: ["An account with this email already exists."],
      });
    } else if (!departmentSlugs.has(row.department_slug)) {
      errors.push({
        line: row.line,
        email: row.email,
        errors: [`Unknown department_slug "${row.department_slug}".`],
      });
    } else {
      validRows.push(row);
    }
  }

  if (mode === "preview") {
    return apiSuccess({
      mode,
      valid_rows: validRows,
      errors,
      summary: { valid: validRows.length, invalid: errors.length },
    });
  }

  const { data: departmentRecords, error: departmentRecordsError } =
    await authorization.actor.supabase.from("departments").select("id, slug");
  if (departmentRecordsError) {
    return apiError("Could not load departments for import.", 500, "department_lookup_failed");
  }
  const departmentIds = new Map(departmentRecords.map((department) => [department.slug, department.id]));
  const results: Array<{ line: number; email: string; id: string }> = [];

  for (const row of validRows) {
    const { data: invitation, error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(row.email, {
        data: { full_name: row.full_name },
        redirectTo: new URL("/auth/callback", request.url).toString(),
      });

    if (inviteError || !invitation.user) {
      errors.push({
        line: row.line,
        email: row.email,
        errors: [inviteError?.message ?? "Could not create an invitation."],
      });
      continue;
    }

    const userId = invitation.user.id;
    const { error: profileError } = await adminClient.from("profiles").upsert({
      id: userId,
      full_name: row.full_name,
      role: "faculty",
    });
    if (profileError) {
      const cleanupError = await removeInvitedAccount(adminClient, userId);
      errors.push({
        line: row.line,
        email: row.email,
        errors: [
          "An invitation was sent, but the faculty account profile could not be saved.",
          ...(cleanupError ? [cleanupError] : ["The invited account was removed."]),
        ],
      });
      continue;
    }

    const { error: facultyError } = await adminClient.from("faculty_profiles").insert({
      id: userId,
      department_id: departmentIds.get(row.department_slug) as string,
      title: row.title,
      bio: row.bio,
      office_location: row.office_location,
      website_url: row.website_url,
      is_verified: false,
    });
    if (facultyError) {
      const cleanupError = await removeInvitedAccount(adminClient, userId);
      errors.push({
        line: row.line,
        email: row.email,
        errors: [
          "An invitation was sent, but the faculty directory profile could not be saved.",
          ...(cleanupError ? [cleanupError] : ["The invited account was removed."]),
        ],
      });
      continue;
    }

    if (row.expertise.length > 0) {
      const { error: expertiseError } = await adminClient.from("faculty_expertise").insert(
        row.expertise.map((expertise) => ({
          faculty_profile_id: userId,
          expertise,
        }))
      );
      if (expertiseError) {
        const cleanupError = await removeInvitedAccount(adminClient, userId);
        errors.push({
          line: row.line,
          email: row.email,
          errors: [
            "An invitation was sent, but faculty expertise could not be saved.",
            ...(cleanupError ? [cleanupError] : ["The invited account was removed."]),
          ],
        });
        continue;
      }
    }

    results.push({ line: row.line, email: row.email, id: userId });
  }

  return apiSuccess({
    mode,
    imported: results,
    errors,
    summary: { imported: results.length, invalid: errors.length },
  });
}
