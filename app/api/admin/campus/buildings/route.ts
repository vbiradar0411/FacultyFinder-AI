import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  isNonEmptyString,
  readJsonObject,
} from "@/lib/http/json";

export async function GET() {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const { data, error } = await result.actor.supabase
    .from("campus_buildings")
    .select("*")
    .order("name");

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ buildings: data });
}

export async function POST(request: Request) {
  const result = await authorizeRequest(["admin"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const { name, code, address } = parsed.body;
  if (
    Object.keys(parsed.body).some((key) => !["name", "code", "address"].includes(key)) ||
    !isNonEmptyString(name) ||
    name.trim().length > 120 ||
    !isNonEmptyString(code) ||
    code.trim().length > 32 ||
    (address !== undefined &&
      address !== null &&
      (typeof address !== "string" || address.length > 300))
  ) {
    return apiError(
      "Provide a valid building name, code, and optional address.",
      400,
      "invalid_building"
    );
  }

  const { data, error } = await result.actor.supabase
    .from("campus_buildings")
    .insert({
      name: name.trim(),
      code: code.trim(),
      address: typeof address === "string" ? address : null,
    })
    .select("*")
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ building: data }, 201);
}
