import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse, isUuid } from "@/lib/http/json";

export async function GET(request: Request) {
  const result = await authorizeRequest();
  if (!result.ok) return result.response;

  const buildingId = new URL(request.url).searchParams.get("building_id");
  if (buildingId && !isUuid(buildingId)) {
    return apiError("building_id must be a valid UUID.", 400, "invalid_id");
  }

  let query = result.actor.supabase
    .from("campus_rooms")
    .select("id, building_id, room_number, capacity, created_at")
    .order("building_id")
    .order("room_number");

  if (buildingId) query = query.eq("building_id", buildingId);

  const { data, error } = await query;
  if (error) return databaseErrorResponse(error);
  return apiSuccess({ rooms: data });
}
