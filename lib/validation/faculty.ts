import { isUuid, isNonEmptyString, type JsonObject } from "@/lib/http/json";

type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type FacultyProfileFields = {
  department_id?: string;
  title?: string;
  bio?: string | null;
  office_location?: string | null;
  website_url?: string | null;
  is_accepting_students?: boolean;
};

const profileFields = new Set([
  "department_id",
  "title",
  "bio",
  "office_location",
  "website_url",
  "is_accepting_students",
]);

export function parseFacultyProfileFields(
  body: JsonObject,
  requireDepartment: boolean
): ValidationResult<FacultyProfileFields> {
  if (Object.keys(body).some((key) => !profileFields.has(key))) {
    return { ok: false, error: "The request contains unsupported profile fields." };
  }

  const value: FacultyProfileFields = {};

  if (requireDepartment || "department_id" in body) {
    if (!isUuid(body.department_id)) {
      return { ok: false, error: "department_id must be a valid UUID." };
    }
    value.department_id = body.department_id;
  }

  if (requireDepartment || "title" in body) {
    if (!isNonEmptyString(body.title) || body.title.trim().length > 120) {
      return { ok: false, error: "title must contain 1 to 120 characters." };
    }
    value.title = body.title.trim();
  }

  if ("bio" in body) {
    if (body.bio !== null && (typeof body.bio !== "string" || body.bio.length > 5000)) {
      return { ok: false, error: "bio must be text of at most 5000 characters or null." };
    }
    value.bio = body.bio as string | null;
  }

  if ("office_location" in body) {
    if (
      body.office_location !== null &&
      (typeof body.office_location !== "string" || body.office_location.length > 200)
    ) {
      return { ok: false, error: "office_location must be at most 200 characters or null." };
    }
    value.office_location = body.office_location as string | null;
  }

  if ("website_url" in body) {
    if (body.website_url !== null) {
      if (typeof body.website_url !== "string" || body.website_url.length > 2048) {
        return { ok: false, error: "website_url must be at most 2048 characters or null." };
      }

      try {
        const url = new URL(body.website_url);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return { ok: false, error: "website_url must use HTTP or HTTPS." };
        }
      } catch (error) {
        if (error instanceof TypeError) {
          return { ok: false, error: "website_url must be a valid HTTP or HTTPS URL." };
        }
        throw error;
      }
    }
    value.website_url = body.website_url as string | null;
  }

  if ("is_accepting_students" in body) {
    if (typeof body.is_accepting_students !== "boolean") {
      return { ok: false, error: "is_accepting_students must be a boolean." };
    }
    value.is_accepting_students = body.is_accepting_students;
  }

  if (!requireDepartment && Object.keys(value).length === 0) {
    return { ok: false, error: "At least one editable profile field is required." };
  }

  return { ok: true, value };
}

export type FacultyAvailabilityFields = {
  day_of_week?: number;
  starts_at?: string;
  ends_at?: string;
  meeting_type?: "in_person" | "virtual" | "either";
  room_id?: string | null;
  location?: string | null;
};

const availabilityFields = new Set([
  "day_of_week",
  "starts_at",
  "ends_at",
  "meeting_type",
  "room_id",
  "location",
]);

const timePattern = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/;

function timeInSeconds(value: string) {
  const [hours, minutes, seconds = "0"] = value.split(":");
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export function parseFacultyAvailabilityFields(
  body: JsonObject,
  partial: boolean
): ValidationResult<FacultyAvailabilityFields> {
  if (Object.keys(body).some((key) => !availabilityFields.has(key))) {
    return { ok: false, error: "The request contains unsupported availability fields." };
  }

  const value: FacultyAvailabilityFields = {};

  if ("day_of_week" in body) {
    if (
      typeof body.day_of_week !== "number" ||
      !Number.isInteger(body.day_of_week) ||
      body.day_of_week < 0 ||
      body.day_of_week > 6
    ) {
      return { ok: false, error: "day_of_week must be an integer from 0 to 6." };
    }
    value.day_of_week = body.day_of_week;
  }

  for (const field of ["starts_at", "ends_at"] as const) {
    if (field in body) {
      if (typeof body[field] !== "string" || !timePattern.test(body[field])) {
        return { ok: false, error: `${field} must be a valid local time in HH:MM[:SS] format.` };
      }
      value[field] = body[field];
    }
  }

  if ("meeting_type" in body) {
    if (!["in_person", "virtual", "either"].includes(String(body.meeting_type))) {
      return { ok: false, error: "meeting_type must be in_person, virtual, or either." };
    }
    value.meeting_type = body.meeting_type as FacultyAvailabilityFields["meeting_type"];
  }

  if ("room_id" in body) {
    if (body.room_id !== null && !isUuid(body.room_id)) {
      return { ok: false, error: "room_id must be a valid UUID or null." };
    }
    value.room_id = body.room_id as string | null;
  }

  if ("location" in body) {
    if (body.location !== null && (typeof body.location !== "string" || body.location.length > 200)) {
      return { ok: false, error: "location must be at most 200 characters or null." };
    }
    value.location = body.location as string | null;
  }

  if (!partial && (!("day_of_week" in value) || !value.starts_at || !value.ends_at)) {
    return { ok: false, error: "day_of_week, starts_at, and ends_at are required." };
  }

  if (
    value.starts_at &&
    value.ends_at &&
    timeInSeconds(value.ends_at) <= timeInSeconds(value.starts_at)
  ) {
    return { ok: false, error: "ends_at must be later than starts_at." };
  }

  if (partial && Object.keys(value).length === 0) {
    return { ok: false, error: "At least one availability field is required." };
  }

  return { ok: true, value };
}
