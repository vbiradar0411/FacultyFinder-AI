import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";
import { parseFacultyAvailabilityFields } from "@/lib/validation/faculty";

type PresenceStatus = "present" | "not_present" | "unknown";

function parseExpiration(body: Record<string, unknown>): { ok: true; value: string | null } | { ok: false; error: string } {
  const raw = body.expires_at ?? body.expiry ?? body.expiresAt;
  if (raw === undefined || raw === null) {
    const ttl = body.expires_in_seconds;
    if (ttl !== undefined) {
      if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl < 0) {
        return { ok: false, error: "expires_in_seconds must be a non-negative number." };
      }
      return { ok: true, value: new Date(Date.now() + ttl * 1000).toISOString() };
    }
    return { ok: true, value: null };
  }
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, error: "expires_at must be a valid ISO 8601 timestamp or null." };
  }

  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: "expires_at must be a valid ISO 8601 timestamp or null." };
  }
  return { ok: true, value: new Date(parsed).toISOString() };
}

function normalizePresenceStatus(body: Record<string, unknown>): PresenceStatus | null {
  const raw = body.status ?? body.availability_status ?? body.availability;
  if (typeof raw === "boolean") return raw ? "present" : "not_present";
  if (typeof raw !== "string") {
    if (typeof body.is_available === "boolean") {
      return body.is_available ? "present" : "not_present";
    }
    return null;
  }

  switch (raw.trim().toLowerCase()) {
    case "available":
    case "present":
    case "in":
      return "present";
    case "busy":
    case "unavailable":
    case "not_available":
    case "not_present":
    case "out":
      return "not_present";
    case "unknown":
      return "unknown";
    default:
      return null;
  }
}

export async function GET() {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const { data, error } = await result.actor.supabase
    .from("faculty_availability")
    .select("*")
    .eq("faculty_profile_id", result.actor.user.id)
    .order("day_of_week")
    .order("starts_at");

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ availability: data });
}

export async function POST(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const validated = parseFacultyAvailabilityFields(parsed.body, false);
  if (!validated.ok) {
    return apiError(validated.error, 400, "invalid_availability");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_availability")
    .insert({
      ...validated.value,
      faculty_profile_id: result.actor.user.id,
      day_of_week: validated.value.day_of_week as number,
      starts_at: validated.value.starts_at as string,
      ends_at: validated.value.ends_at as string,
    })
    .select("*")
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ availability: data }, 201);
}

export async function PATCH(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const status = normalizePresenceStatus(parsed.body);
  if (status) {
    const expiration = parseExpiration(parsed.body);
    if (!expiration.ok) {
      return apiError(expiration.error, 400, "invalid_availability");
    }

    const location =
      typeof parsed.body.location === "string" ? parsed.body.location.trim().slice(0, 200) : null;
    const now = new Date().toISOString();

    const { data, error } = await result.actor.supabase
      .from("faculty_presence")
      .upsert(
        {
          faculty_profile_id: result.actor.user.id,
          status,
          location: status === "present" ? location : null,
          checked_in_at: status === "present" ? now : null,
          expires_at: status === "unknown" ? null : expiration.value,
          updated_at: now,
        },
        { onConflict: "faculty_profile_id" }
      )
      .select("faculty_profile_id, status, location, checked_in_at, expires_at")
      .single();

    if (error) return databaseErrorResponse(error);

    const expirationTime = data.expires_at ? Date.parse(data.expires_at) : null;
    const expired =
      expirationTime !== null &&
      Number.isFinite(expirationTime) &&
      expirationTime <= Date.now();
    if (expired) {
      return apiSuccess({
        availability: {
          faculty_profile_id: data.faculty_profile_id,
          status: "unknown",
          location: null,
          checked_in_at: null,
          expires_at: data.expires_at,
          expired: true,
          source: "supabase",
        },
      });
    }

    return apiSuccess({
      availability: { ...data, expired: false, source: "supabase" },
    });
  }

  const availabilityId = parsed.body.id ?? parsed.body.availability_id;
  if (availabilityId !== undefined) {
    if (!isUuid(availabilityId)) {
      return apiError("id must be a valid UUID.", 400, "invalid_id");
    }
  }

  const body = { ...parsed.body } as Record<string, unknown>;
  delete body.id;
  delete body.availability_id;
  const legacyBody = Object.fromEntries(
    Object.entries(body).filter(([key]) =>
      ["day_of_week", "starts_at", "ends_at", "meeting_type", "room_id", "location"].includes(key)
    )
  );

  if (typeof availabilityId === "string") {
    const validated = parseFacultyAvailabilityFields(
      legacyBody as typeof parsed.body,
      true
    );
    if (!validated.ok) {
      return apiError(validated.error, 400, "invalid_availability");
    }

    const { data, error } = await result.actor.supabase
      .from("faculty_availability")
      .update(validated.value)
      .eq("id", availabilityId)
      .eq("faculty_profile_id", result.actor.user.id)
      .select("*")
      .maybeSingle();

    if (error) return databaseErrorResponse(error);
    if (!data) return apiError("Availability entry not found.", 404, "not_found");
    return apiSuccess({ availability: data });
  }

  return apiError(
    "Provide status, availability_status, is_available, or an availability id.",
    400,
    "invalid_availability"
  );
}
