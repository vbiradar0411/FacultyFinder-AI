import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse } from "@/lib/http/json";

export async function GET() {
  const authorization = await authorizeRequest(["admin"]);
  if (!authorization.ok) return authorization.response;

  const { data: faculty, error: facultyError } = await authorization.actor.supabase
    .from("faculty_profiles")
    .select(
      "id, department_id, title, bio, office_location, website_url, is_verified, created_at"
    )
    .eq("is_verified", false)
    .order("created_at");

  if (facultyError) return databaseErrorResponse(facultyError);
  if (faculty.length === 0) return apiSuccess({ faculty: [] });

  const facultyIds = faculty.map((item) => item.id);
  const departmentIds = [...new Set(faculty.map((item) => item.department_id))];
  const [profilesResult, departmentsResult] = await Promise.all([
    authorization.actor.supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "faculty")
      .in("id", facultyIds),
    authorization.actor.supabase
      .from("departments")
      .select("id, name")
      .in("id", departmentIds),
  ]);
  if (profilesResult.error) return databaseErrorResponse(profilesResult.error);
  if (departmentsResult.error) return databaseErrorResponse(departmentsResult.error);

  const namesById = new Map(profilesResult.data.map((profile) => [profile.id, profile.full_name]));
  const departmentsById = new Map(
    departmentsResult.data.map((department) => [department.id, department.name])
  );
  const pending = faculty
    .filter((item) => namesById.has(item.id))
    .map((item) => ({
      ...item,
      full_name: namesById.get(item.id),
      department_name: departmentsById.get(item.department_id) ?? null,
    }));

  if (pending.length !== faculty.length) {
    return apiError(
      "Some pending faculty profiles are missing their account or department record.",
      500,
      "incomplete_faculty_record"
    );
  }
  return apiSuccess({ faculty: pending });
}
