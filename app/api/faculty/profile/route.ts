import { authorizeRequest } from "@/lib/auth/authorization";
import {
  apiError,
  apiSuccess,
  databaseErrorResponse,
  readJsonObject,
} from "@/lib/http/json";
import { parseFacultyProfileFields } from "@/lib/validation/faculty";

const facultyProfileColumns =
  "id, department_id, title, bio, office_location, website_url, is_accepting_students, is_verified, created_at, updated_at";

export async function GET() {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const { data, error } = await result.actor.supabase
    .from("faculty_profiles")
    .select(facultyProfileColumns)
    .eq("id", result.actor.user.id)
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Faculty profile not found.", 404, "not_found");

  return apiSuccess({ facultyProfile: data });
}

export async function POST(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const validated = parseFacultyProfileFields(parsed.body, true);
  if (!validated.ok) {
    return apiError(validated.error, 400, "invalid_profile");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_profiles")
    .insert({
      ...validated.value,
      id: result.actor.user.id,
      title: validated.value.title as string,
      department_id: validated.value.department_id as string,
    })
    .select(facultyProfileColumns)
    .single();

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ facultyProfile: data }, 201);
}

export async function PATCH(request: Request) {
  const result = await authorizeRequest(["faculty"]);
  if (!result.ok) return result.response;

  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const validated = parseFacultyProfileFields(parsed.body, false);
  if (!validated.ok) {
    return apiError(validated.error, 400, "invalid_profile");
  }

  const { data, error } = await result.actor.supabase
    .from("faculty_profiles")
    .update(validated.value)
    .eq("id", result.actor.user.id)
    .select(facultyProfileColumns)
    .maybeSingle();

  if (error) return databaseErrorResponse(error);
  if (!data) return apiError("Faculty profile not found.", 404, "not_found");

  return apiSuccess({ facultyProfile: data });
}
