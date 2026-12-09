import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isNonEmptyString,
  isUuid,
  readJsonObject,
} from "@/lib/http/json";

type RouteContext = { params: Promise<{ buildingId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { buildingId } = await context.params;
  if (!isUuid(buildingId)) {
    return apiError("buildingId must be a valid UUID.", 400, "invalid_id");
  }

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const updates: { name?: string; code?: string; address?: string | null } = {};
  const { name, code, address } = parsed.body;

  if (
    Object.keys(parsed.body).some((key) => !["name", "code", "address"].includes(key)) ||
    Object.keys(parsed.body).length === 0
  ) {
    return apiError("Provide one or more editable building fields.", 400, "invalid_building");
  }
  if ("name" in parsed.body) {
    if (!isNonEmptyString(name) || name.trim().length > 120) {
      return apiError("name must contain 1 to 120 characters.", 400, "invalid_building");
    }
    updates.name = name.trim();
  }
  if ("code" in parsed.body) {
    if (!isNonEmptyString(code) || code.trim().length > 32) {
      return apiError("code must contain 1 to 32 characters.", 400, "invalid_building");
    }
    updates.code = code.trim();
  }
  if ("address" in parsed.body) {
    if (address !== null && (typeof address !== "string" || address.length > 300)) {
      return apiError(
        "address must be at most 300 characters or null.",
        400,
        "invalid_building"
      );
    }
    updates.address = address as string | null;
  }

  const { data, error } = await result.actor.supabase
    .from("campus_buildings")
    .update(updates)
    .eq("id", buildingId)
    .select("*")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Building not found.", 404, "not_found");

  return apiSuccess({ building: data });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { buildingId } = await context.params;
  if (!isUuid(buildingId)) {
    return apiError("buildingId must be a valid UUID.", 400, "invalid_id");
  }

  const { data, error } = await result.actor.supabase
    .from("campus_buildings")
    .delete()
    .eq("id", buildingId)
    .select("id")
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Building not found.", 404, "not_found");

  return apiSuccess({ deleted: true });
}
