import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";
import { parseFacultyAvailabilityFields } from "@/lib/validation/faculty";

type RouteContext = { params: Promise<{ availabilityId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const { availabilityId } = await context.params;
  if (!isUuid(availabilityId)) {
    return apiError("availabilityId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const validated = parseFacultyAvailabilityFields(parsed.body, true);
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

export async function DELETE(_request: Request, context: RouteContext) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const { availabilityId } = await context.params;
  if (!isUuid(availabilityId)) {
    return apiError("availabilityId must be a valid UUID.", 400, "invalid_id");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_availability")
    .delete()
    .eq("id", availabilityId)
    .eq("faculty_profile_id", result.actor.user.id)
    .select("id")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Availability entry not found.", 404, "not_found");

  return apiSuccess({ deleted: true });
}
