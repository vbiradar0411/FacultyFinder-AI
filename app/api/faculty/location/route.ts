import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

export async function PATCH(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const allowed = new Set([
    "location",
    "building_id",
    "room_id",
    "latitude",
    "longitude",
    "expires_at",
    "expiry",
    "expires_in_seconds",
    "status",
  ]);
  if (Object.keys(parsed.body).some((key) => !allowed.has(key))) {
    return apiError("The request contains unsupported location fields.", 400, "invalid_location");
  }

  const rawLocation =
    parsed.body.location === undefined ? undefined : parsed.body.location;
  if (
    rawLocation !== undefined &&
    rawLocation !== null &&
    (typeof rawLocation !== "string" || rawLocation.trim().length > 200)
  ) {
    return apiError("location must be text of at most 200 characters or null.", 400, "invalid_location");
  }

  const buildingId = parsed.body.building_id;
  const roomId = parsed.body.room_id;
  if (buildingId !== undefined && buildingId !== null && !isUuid(buildingId)) {
    return apiError("building_id must be a valid UUID or null.", 400, "invalid_location");
  }
  if (roomId !== undefined && roomId !== null && !isUuid(roomId)) {
    return apiError("room_id must be a valid UUID or null.", 400, "invalid_location");
  }

  const rawLatitude = parsed.body.latitude;
  const rawLongitude = parsed.body.longitude;
  if (
    rawLatitude !== undefined &&
    rawLatitude !== null &&
    (typeof rawLatitude !== "number" ||
      !Number.isFinite(rawLatitude) ||
      rawLatitude < -90 ||
      rawLatitude > 90)
  ) {
    return apiError("latitude must be a number from -90 to 90 or null.", 400, "invalid_location");
  }
  if (
    rawLongitude !== undefined &&
    rawLongitude !== null &&
    (typeof rawLongitude !== "number" ||
      !Number.isFinite(rawLongitude) ||
      rawLongitude < -180 ||
      rawLongitude > 180)
  ) {
    return apiError("longitude must be a number from -180 to 180 or null.", 400, "invalid_location");
  }

  const rawExpiration = parsed.body.expires_at ?? parsed.body.expiry;
  let expiresAt: string | null = null;
  if (rawExpiration !== undefined && rawExpiration !== null) {
    if (typeof rawExpiration !== "string" || !Number.isFinite(Date.parse(rawExpiration))) {
      return apiError("expires_at must be a valid ISO 8601 timestamp or null.", 400, "invalid_location");
    }
    expiresAt = new Date(Date.parse(rawExpiration)).toISOString();
  } else if (parsed.body.expires_in_seconds !== undefined) {
    const ttl = parsed.body.expires_in_seconds;
    if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl < 0) {
      return apiError("expires_in_seconds must be a non-negative number.", 400, "invalid_location");
    }
    expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
  }

  let location =
    typeof rawLocation === "string" ? rawLocation.trim() || null : null;

  if (roomId) {
    const { data: room, error } = await result.actor.supabase
      .from("campus_rooms")
      .select("room_number, building_id")
      .eq("id", roomId)
      .maybeSingle();
    if (error) return databaseErrorResponse(error);
    if (!room) return apiError("Room not found.", 404, "not_found");

    const { data: building, error: buildingError } = await result.actor.supabase
      .from("campus_buildings")
      .select("name")
      .eq("id", room.building_id)
      .maybeSingle();
    if (buildingError) return databaseErrorResponse(buildingError);
    location = building
      ? `${building.name}, Room ${room.room_number}`
      : `Room ${room.room_number}`;
  } else if (buildingId) {
    const { data: building, error } = await result.actor.supabase
      .from("campus_buildings")
      .select("name, code")
      .eq("id", buildingId)
      .maybeSingle();
    if (error) return databaseErrorResponse(error);
    if (!building) return apiError("Building not found.", 404, "not_found");
    location = building.name;
  }

  const requestedStatus =
    typeof parsed.body.status === "string"
      ? parsed.body.status.trim().toLowerCase()
      : null;
  const unknown =
    rawLocation === null ||
    location === null ||
    requestedStatus === "unknown" ||
    requestedStatus === "clear";

  const status = unknown ? "unknown" : "present";
  const now = new Date().toISOString();

  const { data, error } = await result.actor.supabase
    .from("faculty_presence")
    .upsert(
      {
        faculty_profile_id: result.actor.user.id,
        status,
        location: unknown ? null : location,
        checked_in_at: unknown ? null : now,
        expires_at: expiresAt,
        latitude: typeof rawLatitude === "number" ? rawLatitude : null,
        longitude: typeof rawLongitude === "number" ? rawLongitude : null,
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

  return apiSuccess({
    location: {
      faculty_profile_id: data.faculty_profile_id,
      status: expired ? "unknown" : data.status,
      location: expired ? null : data.location,
      checked_in_at: expired ? null : data.checked_in_at,
      expires_at: data.expires_at,
      expired,
      // GPS values are intentionally accepted only for server-side persistence,
      // and are never included in API responses.
    },
  });
}
