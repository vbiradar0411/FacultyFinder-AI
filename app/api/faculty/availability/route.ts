import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse, readJsonObject } from "@/lib/http/json";
import { parseFacultyAvailabilityFields } from "@/lib/validation/faculty";

export async function GET() {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const { data, error } = await result.actor.supabase
    .from("faculty_availability")
    .select("*")
    .eq("faculty_profile_id", result.actor.user.id)
    .order("day_of_week")
    .order("starts_at");

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ availability: data });
}

export async function POST(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const validated = parseFacultyAvailabilityFields(parsed.body, false);
  if (!validated.ok) {
    return apiError(validated.error, 400, "invalid_availability");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_availability")
    .insert({
      ...validated.value,
      faculty_profile_id: result.actor.user.id,
      day_of_week: validated.value.day_of_week as number,
      starts_at: validated.value.starts_at as string,
      ends_at: validated.value.ends_at as string,
    })
    .select("*")
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ availability: data }, 201);
}
