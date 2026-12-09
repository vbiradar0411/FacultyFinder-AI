import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, readJsonObject } from "@/lib/http/json";
import { searchFaculty } from "@/lib/services/faculty-directory";
import { parseFacultySearchBody, parseFacultySearchParams } from "@/lib/validation/backend";

export async function GET(request: Request) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const parsed = parseFacultySearchParams(new URL(request.url).searchParams);
  if (!parsed.ok) return apiError("Unable to search faculty", 400, "SEARCH_FAILED");

  const result = await searchFaculty(authorization.actor.supabase, parsed.value);
  if (!result.ok) return apiError("Unable to search faculty", 500, "SEARCH_FAILED");

  return apiSuccess({ results: result.data });
}

export async function POST(request: Request) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const parsedBody = await readJsonObject(request);
  if (!parsedBody.ok) {
    return apiError("Unable to search faculty", 400, "SEARCH_FAILED");
  }

  const parsed = parseFacultySearchBody(parsedBody.body);
  if (!parsed.ok) return apiError("Unable to search faculty", 400, "SEARCH_FAILED");

  const result = await searchFaculty(authorization.actor.supabase, parsed.value);
  if (!result.ok) return apiError("Unable to search faculty", 500, "SEARCH_FAILED");

  return apiSuccess({ results: result.data });
}
