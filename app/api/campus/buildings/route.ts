import { authorizeRequest } from "@/lib/auth/authorization";
import { apiSuccess, databaseErrorResponse } from "@/lib/http/json";

export async function GET() {
  const result = await authorizeRequest();
  if (!result.ok) return result.response;

  const { data, error } = await result.actor.supabase
    .from("campus_buildings")
    .select("id, name, code, address, created_at")
    .order("name");

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ buildings: data });
}
