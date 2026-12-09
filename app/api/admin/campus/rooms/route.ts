import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isNonEmptyString,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

export async function GET(request: Request) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const buildingId = new URL(request.url).searchParams.get("building_id");
  if (buildingId && !isUuid(buildingId)) {
    return apiError("building_id must be a valid UUID.", 400, "invalid_id");
  }

  let query = result.actor.supabase
    .from("campus_rooms")
    .select("*")
    .order("building_id")
    .order("room_number");

  if (buildingId) query = query.eq("building_id", buildingId);

  const { data, error } = await query;
  if (error) return databaseErrorResponse(error);
  return apiSuccess({ rooms: data });
}

export async function POST(request: Request) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const { building_id: buildingId, room_number: roomNumber, capacity } = parsed.body;
  if (
    Object.keys(parsed.body).some(
      (key) => !["building_id", "room_number", "capacity"].includes(key)
    ) ||
    !isUuid(buildingId) ||
    !isNonEmptyString(roomNumber) ||
    roomNumber.trim().length > 32 ||
    (capacity !== undefined &&
      capacity !== null &&
      (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < 1))
  ) {
    return apiError(
      "Provide a valid building_id, room_number, and optional positive capacity.",
      400,
      "invalid_room"
    );
  }

  const { data, error } = await result.actor.supabase
    .from("campus_rooms")
    .insert({
      building_id: buildingId,
      room_number: roomNumber.trim(),
      capacity: typeof capacity === "number" ? capacity : null,
    })
    .select("*")
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ room: data }, 201);
}
