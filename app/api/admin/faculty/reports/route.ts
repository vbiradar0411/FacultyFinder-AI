import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

const reportStatuses = ["under_review", "resolved", "dismissed"] as const;
type ReportStatus = (typeof reportStatuses)[number];

export async function GET(request: Request) {
  const authorization = await authorizeRequest(["admin"]);
  if (!authorization.ok) return authorization.response;

  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  if (status && !["open", ...reportStatuses].includes(status)) {
    return apiError("status must be open, under_review, resolved, or dismissed.", 400, "invalid_status");
  }

  let query = authorization.actor.supabase
    .from("faculty_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) query = query.eq("status", status as "open" | ReportStatus);

  const { data, error } = await query;
  if (error) return databaseErrorResponse(error);
  return apiSuccess({ reports: data });
}

export async function PATCH(request: Request) {
  const authorization = await authorizeRequest(["admin"]);
  if (!authorization.ok) return authorization.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const { id, status } = parsed.body;
  if (
    Object.keys(parsed.body).some((key) => !["id", "status"].includes(key)) ||
    !isUuid(id) ||
    typeof status !== "string" ||
    !reportStatuses.includes(status as ReportStatus)
  ) {
    return apiError(
      "Provide a valid report id and status (under_review, resolved, or dismissed).",
      400,
      "invalid_report_update"
    );
  }

  const { data, error } = await authorization.actor.supabase
    .from("faculty_reports")
    .update({
      status: status as ReportStatus,
      reviewed_by_profile_id: authorization.actor.user.id,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Faculty report not found.", 404, "not_found");
  return apiSuccess({ report: data });
}
