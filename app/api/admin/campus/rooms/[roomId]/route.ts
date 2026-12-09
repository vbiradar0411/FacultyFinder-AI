import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isNonEmptyString,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

type RouteContext = { params: Promise<{ roomId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { roomId } = await context.params;
  if (!isUuid(roomId)) {
    return apiError("roomId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const updates: {
    building_id?: string;
    room_number?: string;
    capacity?: number | null;
  } = {};
  const { building_id: buildingId, room_number: roomNumber, capacity } = parsed.body;

  if (
    Object.keys(parsed.body).some(
      (key) => !["building_id", "room_number", "capacity"].includes(key)
    ) ||
    Object.keys(parsed.body).length === 0
  ) {
    return apiError("Provide one or more editable room fields.", 400, "invalid_room");
  }
  if ("building_id" in parsed.body) {
    if (!isUuid(buildingId)) {
      return apiError("building_id must be a valid UUID.", 400, "invalid_room");
    }
    updates.building_id = buildingId;
  }
  if ("room_number" in parsed.body) {
    if (!isNonEmptyString(roomNumber) || roomNumber.trim().length > 32) {
      return apiError("room_number must contain 1 to 32 characters.", 400, "invalid_room");
    }
    updates.room_number = roomNumber.trim();
  }
  if ("capacity" in parsed.body) {
    if (
      capacity !== null &&
      (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < 1)
    ) {
      return apiError("capacity must be a positive integer or null.", 400, "invalid_room");
    }
    updates.capacity = capacity as number | null;
  }

  const { data, error } = await result.actor.supabase
    .from("campus_rooms")
    .update(updates)
    .eq("id", roomId)
    .select("*")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Room not found.", 404, "not_found");

  return apiSuccess({ room: data });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { roomId } = await context.params;
  if (!isUuid(roomId)) {
    return apiError("roomId must be a valid UUID.", 400, "invalid_id");
  }

  const { data, error } = await result.actor.supabase
    .from("campus_rooms")
    .delete()
    .eq("id", roomId)
    .select("id")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Room not found.", 404, "not_found");

  return apiSuccess({ deleted: true });
}
