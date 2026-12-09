import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess } from "@/lib/http/json";
import { searchFaculty } from "@/lib/services/faculty-directory";
import { parseFacultySearchParams } from "@/lib/validation/backend";

export async function GET(request: Request) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const parsed = parseFacultySearchParams(new URL(request.url).searchParams);
  if (!parsed.ok) return apiError(parsed.message, 400, "INVALID_FILTERS");

  const result = await searchFaculty(authorization.actor.supabase, parsed.value);
  if (!result.ok) {
    return apiError("Unable to retrieve faculty", 500, "FACULTY_LIST_FAILED");
  }

  return apiSuccess({ results: result.data });
}
