import { isUuid, type JsonObject } from "@/lib/http/json";
import type { FacultySearchFilters } from "@/lib/services/faculty-types";

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string };

export function parseFacultySearchParams(
  params: URLSearchParams
): ValidationResult<FacultySearchFilters> {
  const query = params.get("q")?.trim() || null;
  const departmentId = params.get("department_id")?.trim() || null;
  const expertise = params.get("expertise")?.trim() || null;
  const rawLimit = params.get("limit");
  const rawOffset = params.get("offset");
  const limit = rawLimit === null ? 20 : Number(rawLimit);
  const offset = rawOffset === null ? 0 : Number(rawOffset);

  if (query && query.length > 120) {
    return { ok: false, message: "q must be at most 120 characters." };
  }
  if (departmentId && !isUuid(departmentId)) {
    return { ok: false, message: "department_id must be a valid UUID." };
  }
  if (expertise && expertise.length > 120) {
    return { ok: false, message: "expertise must be at most 120 characters." };
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return { ok: false, message: "limit must be an integer from 1 to 100." };
  }
  if (!Number.isInteger(offset) || offset < 0 || offset > 10000) {
    return { ok: false, message: "offset must be an integer from 0 to 10000." };
  }

  return {
    ok: true,
    value: { query, departmentId, expertise, limit, offset },
  };
}

export function parseFacultySearchBody(
  body: JsonObject
): ValidationResult<FacultySearchFilters> {
  const allowedFields = new Set(["q", "department_id", "expertise", "limit", "offset"]);
  if (Object.keys(body).some((key) => !allowedFields.has(key))) {
    return { ok: false, message: "Search body contains unsupported fields." };
  }

  const params = new URLSearchParams();
  for (const field of ["q", "department_id", "expertise"] as const) {
    const value = body[field];
    if (value !== undefined && value !== null) {
      if (typeof value !== "string") {
        return { ok: false, message: `${field} must be a string.` };
      }
      params.set(field, value);
    }
  }

  for (const field of ["limit", "offset"] as const) {
    const value = body[field];
    if (value !== undefined) {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return { ok: false, message: `${field} must be an integer.` };
      }
      params.set(field, String(value));
    }
  }

  return parseFacultySearchParams(params);
}

export function parseStudentQuestion(body: JsonObject): ValidationResult<string> {
  if (
    Object.keys(body).some((key) => key !== "question") ||
    typeof body.question !== "string" ||
    body.question.trim().length === 0 ||
    body.question.trim().length > 2000
  ) {
    return {
      ok: false,
      message: "Provide only a question containing 1 to 2000 characters.",
    };
  }

  return { ok: true, value: body.question.trim() };
}
