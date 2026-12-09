import { authorizeRequest } from "@/lib/auth/authorization";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { apiError, apiSuccess, isUuid, readJsonObject } from "@/lib/http/json";
import type { AppRole } from "@/lib/supabase/database.types";

type RouteContext = { params: Promise<{ profileId: string }> };
const appRoles: readonly AppRole[] = ["student", "faculty", "admin"];

export async function PATCH(request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { profileId } = await context.params;
  if (!isUuid(profileId)) {
    return apiError("profileId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const role = parsed.body.role;
  if (
    Object.keys(parsed.body).length !== 1 ||
    typeof role !== "string" ||
    !appRoles.includes(role as AppRole)
  ) {
    return apiError("role must be student, faculty, or admin.", 400, "invalid_role");
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("profiles")
    .update({ role: role as AppRole })
    .eq("id", profileId)
    .select("id, role")
    .maybeSingle();

  if (error) {
    return apiError("Could not update the profile role.", 500, "role_update_failed");
  }
  if (!data) return apiError("Profile not found.", 404, "not_found");

  return apiSuccess({ profile: data });
}
