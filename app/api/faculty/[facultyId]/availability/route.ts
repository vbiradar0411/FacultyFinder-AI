import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse, isUuid } from "@/lib/http/json";
import { getFacultyAvailability } from "@/lib/services/faculty-directory";

type RouteContext = { params: Promise<{ facultyId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const { facultyId } = await context.params;
  if (!isUuid(facultyId)) return apiError("facultyId must be a valid UUID.", 400, "invalid_id");

  const result = await getFacultyAvailability(
    authorization.actor.supabase,
    facultyId,
    authorization.actor.user.id,
    authorization.actor.profile.role
  );
  if (!result.ok) return databaseErrorResponse(result.error);
  if (!result.data) return apiError("Faculty profile not found.", 404, "not_found");

  return apiSuccess({ availability: result.data, source: result.source });
}
