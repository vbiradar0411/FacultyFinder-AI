import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse, isUuid } from "@/lib/http/json";
import { createAttendanceProvider } from "@/lib/services/attendance";
import { getFacultyById } from "@/lib/services/faculty-directory";

type RouteContext = { params: Promise<{ facultyId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const { facultyId } = await context.params;
  if (!isUuid(facultyId)) return apiError("facultyId must be a valid UUID.", 400, "invalid_id");

  const faculty = await getFacultyById(
    authorization.actor.supabase,
    facultyId,
    authorization.actor.user.id,
    authorization.actor.profile.role
  );
  if (!faculty.ok) return databaseErrorResponse(faculty.error);
  if (!faculty.data) return apiError("Faculty profile not found.", 404, "not_found");

  const presence = await createAttendanceProvider().getPresence(
    facultyId,
    authorization.actor.supabase
  );
  if (!presence.ok) return databaseErrorResponse(presence.error);
  return apiSuccess({ presence: presence.presence });
}
