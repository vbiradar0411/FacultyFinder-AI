export type CsvRecord = { line: number; values: string[] };

export type CsvParseResult =
  | { ok: true; rows: CsvRecord[] }
  | { ok: false; errors: Array<{ line: number; message: string }> };

export type FacultyImportRow = {
  email: string;
  full_name: string;
  department_slug: string;
  title: string;
  bio: string | null;
  office_location: string | null;
  website_url: string | null;
  expertise: string[];
  line: number;
};

export function excludeDuplicateEmails<T extends { email: string; line: number }>(
  rows: T[]
): { uniqueRows: T[]; errors: Array<{ line: number; email: string; errors: string[] }> } {
  const seenEmails = new Map<string, number>();
  const uniqueRows: T[] = [];
  const errors: Array<{ line: number; email: string; errors: string[] }> = [];

  for (const row of rows) {
    const email = row.email.toLowerCase();
    const firstLine = seenEmails.get(email);
    if (firstLine !== undefined) {
      errors.push({
        line: row.line,
        email: row.email,
        errors: [`Duplicate email in CSV; first occurrence is on line ${firstLine}.`],
      });
      continue;
    }

    seenEmails.set(email, row.line);
    uniqueRows.push(row);
  }

  return { uniqueRows, errors };
}

export function parseCsvRecords(csv: string): CsvParseResult {
  const rows: CsvRecord[] = [];
  const errors: Array<{ line: number; message: string }> = [];
  let values: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];

    if (quoted) {
      if (character === '"') {
        if (csv[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
        if (character === "\n") line += 1;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      values.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      values.push(field);
      field = "";
      if (values.some((value) => value.trim() !== "")) rows.push({ line: rowLine, values });
      values = [];
      if (character === "\r" && csv[index + 1] === "\n") index += 1;
      line += 1;
      rowLine = line;
    } else if (character === '"') {
      errors.push({ line, message: "Unexpected quote in an unquoted field." });
      field += character;
    } else {
      field += character;
    }
  }

  if (quoted) errors.push({ line: rowLine, message: "Unclosed quoted field." });
  values.push(field);
  if (values.some((value) => value.trim() !== "")) rows.push({ line: rowLine, values });

  return errors.length > 0 ? { ok: false, errors } : { ok: true, rows };
}

export function validateFacultyCsvRow(
  headers: string[],
  record: CsvRecord
): { row: FacultyImportRow } | { errors: string[] } {
  if (record.values.length !== headers.length) {
    return { errors: [`Expected ${headers.length} columns but found ${record.values.length}.`] };
  }

  const fields = Object.fromEntries(
    headers.map((header, index) => [header, record.values[index].trim()])
  );
  const errors: string[] = [];
  const email = fields.email?.toLowerCase() ?? "";
  const fullName = fields.full_name ?? "";
  const departmentSlug = fields.department_slug ?? "";
  const title = fields.title ?? "";
  const bio = fields.bio ?? "";
  const officeLocation = fields.office_location ?? "";
  const websiteUrl = fields.website_url ?? "";
  const rawExpertise = fields.expertise ?? "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    errors.push("email must be a valid email address of at most 254 characters.");
  }
  if (fullName.length < 1 || fullName.length > 120) {
    errors.push("full_name must contain 1 to 120 characters.");
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(departmentSlug)) {
    errors.push("department_slug must be a valid department slug.");
  }
  if (title.length < 1 || title.length > 120) {
    errors.push("title must contain 1 to 120 characters.");
  }
  if (bio.length > 5000) errors.push("bio must be at most 5000 characters.");
  if (officeLocation.length > 200) errors.push("office_location must be at most 200 characters.");
  if (websiteUrl.length > 2048) errors.push("website_url must be at most 2048 characters.");
  if (websiteUrl) {
    try {
      const url = new URL(websiteUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        errors.push("website_url must use HTTP or HTTPS.");
      }
    } catch (error) {
      if (error instanceof TypeError) errors.push("website_url must be a valid URL.");
      else throw error;
    }
  }

  const expertise = rawExpertise
    ? rawExpertise.split(/[;|]/).map((item) => item.trim()).filter(Boolean)
    : [];
  if (expertise.length > 20) errors.push("expertise may contain at most 20 items.");
  if (expertise.some((item) => item.length > 120)) {
    errors.push("Each expertise item must be at most 120 characters.");
  }
  const normalizedExpertise = expertise.map((item) => item.toLowerCase());
  if (new Set(normalizedExpertise).size !== normalizedExpertise.length) {
    errors.push("expertise contains duplicate items.");
  }

  if (errors.length > 0) return { errors };
  return {
    row: {
      email,
      full_name: fullName,
      department_slug: departmentSlug,
      title,
      bio: bio || null,
      office_location: officeLocation || null,
      website_url: websiteUrl || null,
      expertise,
      line: record.line,
    },
  };
}
