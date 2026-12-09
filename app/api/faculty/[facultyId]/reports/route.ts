import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

type RouteContext = { params: Promise<{ facultyId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const authorization = await authorizeRequest();
  if (!authorization.ok) return authorization.response;

  const { facultyId } = await context.params;
  if (!isUuid(facultyId)) {
    return apiError("facultyId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { reason, details } = parsed.body;
  if (
    Object.keys(parsed.body).some((key) => !["reason", "details"].includes(key)) ||
    typeof reason !== "string" ||
    reason.trim().length < 1 ||
    reason.trim().length > 120 ||
    (details !== undefined &&
      details !== null &&
      (typeof details !== "string" || details.length > 4000))
  ) {
    return apiError(
      "Provide a reason of 1 to 120 characters and optional details of at most 4000 characters.",
      400,
      "invalid_report"
    );
  }

  const { data: faculty, error: facultyError } = await authorization.actor.supabase
    .from("faculty_profiles")
    .select("id")
    .eq("id", facultyId)
    .maybeSingle();
  if (facultyError) return databaseErrorResponse(facultyError);
  if (!faculty) return apiError("Faculty profile not found.", 404, "not_found");

  const { data, error } = await authorization.actor.supabase
    .from("faculty_reports")
    .insert({
      reporter_profile_id: authorization.actor.user.id,
      reported_faculty_profile_id: facultyId,
      reason: reason.trim(),
      details: typeof details === "string" ? details.trim() || null : null,
    })
    .select("id, reported_faculty_profile_id, reason, details, status, created_at")
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ report: data }, 201);
}
