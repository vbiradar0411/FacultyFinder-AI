import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

type RouteContext = { params: Promise<{ facultyProfileId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { facultyProfileId } = await context.params;
  if (!isUuid(facultyProfileId)) {
    return apiError("facultyProfileId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  if (
    Object.keys(parsed.body).length !== 1 ||
    typeof parsed.body.is_verified !== "boolean"
  ) {
    return apiError("Provide only the is_verified boolean field.", 400, "invalid_verification");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_profiles")
    .update({ is_verified: parsed.body.is_verified })
    .eq("id", facultyProfileId)
    .select("id, is_verified, updated_at")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Faculty profile not found.", 404, "not_found");

  return apiSuccess({ facultyProfile: data });
}
