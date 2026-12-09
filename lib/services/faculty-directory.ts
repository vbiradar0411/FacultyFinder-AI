import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mockFaculty } from "@/lib/data/mock-faculty";
import type { Database } from "@/lib/supabase/database.types";
import type {
  FacultyAvailability,
  FacultyDirectoryRecord,
  FacultySearchFilters,
  FacultySearchRecord,
  ServiceResult,
} from "@/lib/services/faculty-types";

const mockDataEnabled = () => process.env.FACULTY_DATA_SOURCE === "mock";

export async function searchFaculty(
  supabase: SupabaseClient<Database>,
  filters: FacultySearchFilters
): Promise<ServiceResult<FacultySearchRecord[]>> {
  if (mockDataEnabled()) {
    const query = filters.query?.toLowerCase() ?? "";
    const expertise = filters.expertise?.toLowerCase() ?? "";
    const matches = mockFaculty.filter((faculty) => {
      const searchable = [
        faculty.full_name,
        faculty.department_name,
        faculty.title,
        faculty.bio ?? "",
        ...faculty.expertise,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!query || searchable.includes(query)) &&
        (!filters.departmentId || faculty.department_id === filters.departmentId) &&
        (!expertise ||
          faculty.expertise.some((item) => item.toLowerCase().includes(expertise)))
      );
    });

    return {
      ok: true,
      data: matches
        .slice(filters.offset, filters.offset + filters.limit)
        .map((record) => ({
          id: record.id,
          full_name: record.full_name,
          department_id: record.department_id,
          department_name: record.department_name,
          title: record.title,
          bio: record.bio,
          office_location: record.office_location,
          website_url: record.website_url,
          is_accepting_students: record.is_accepting_students,
          is_verified: record.is_verified,
          expertise: record.expertise,
        })),
      source: "mock",
    };
  }

  const { data, error } = await supabase.rpc("search_faculty", {
    p_query: filters.query,
    p_department_id: filters.departmentId,
    p_expertise: filters.expertise,
    p_limit: filters.limit,
    p_offset: filters.offset,
  });

  if (error) return { ok: false, error: { code: error.code } };

  return { ok: true, data, source: "supabase" };
}

export async function getFacultyById(
  supabase: SupabaseClient<Database>,
  facultyId: string,
  actorId: string,
  actorRole: "student" | "faculty" | "admin"
): Promise<ServiceResult<FacultyDirectoryRecord | null>> {
  if (mockDataEnabled()) {
    const faculty = mockFaculty.find((record) => record.id === facultyId);
    if (!faculty) return { ok: true, data: null, source: "mock" };
    if (!faculty.is_verified && actorId !== facultyId && actorRole !== "admin") {
      return { ok: true, data: null, source: "mock" };
    }

    return { ok: true, data: faculty, source: "mock" };
  }

  const { data: faculty, error: facultyError } = await supabase
    .from("faculty_profiles")
    .select(
      "id, department_id, title, bio, office_location, website_url, is_accepting_students, is_verified"
    )
    .eq("id", facultyId)
    .maybeSingle();

  if (facultyError) return { ok: false, error: { code: facultyError.code } };
  if (!faculty) return { ok: true, data: null, source: "supabase" };
  if (!faculty.is_verified && actorId !== facultyId && actorRole !== "admin") {
    return { ok: true, data: null, source: "supabase" };
  }

  const [profileResult, departmentResult, expertiseResult, availabilityResult] =
    await Promise.all([
      supabase.from("profiles").select("full_name, role").eq("id", facultyId).maybeSingle(),
      supabase
        .from("departments")
        .select("name")
        .eq("id", faculty.department_id)
        .maybeSingle(),
      supabase
        .from("faculty_expertise")
        .select("expertise")
        .eq("faculty_profile_id", facultyId)
        .order("expertise"),
      supabase
        .from("faculty_availability")
        .select("*")
        .eq("faculty_profile_id", facultyId)
        .order("day_of_week")
        .order("starts_at"),
    ]);

  const relatedError =
    profileResult.error ??
    departmentResult.error ??
    expertiseResult.error ??
    availabilityResult.error;
  if (relatedError) return { ok: false, error: { code: relatedError.code } };

  if (
    !profileResult.data ||
    !departmentResult.data ||
    !expertiseResult.data ||
    !availabilityResult.data
  ) {
    return { ok: false, error: { code: "incomplete_faculty_record" } };
  }
  if (profileResult.data.role !== "faculty" && actorRole !== "admin") {
    return { ok: true, data: null, source: "supabase" };
  }

  return {
    ok: true,
    source: "supabase",
    data: {
      ...faculty,
      full_name: profileResult.data.full_name,
      department_name: departmentResult.data.name,
      expertise: expertiseResult.data.map((item) => item.expertise),
      availability: availabilityResult.data,
    },
  };
}

export async function getFacultyAvailability(
  supabase: SupabaseClient<Database>,
  facultyId: string,
  actorId: string,
  actorRole: "student" | "faculty" | "admin"
): Promise<ServiceResult<FacultyAvailability[] | null>> {
  if (mockDataEnabled()) {
    const faculty = mockFaculty.find((record) => record.id === facultyId);
    if (!faculty || (!faculty.is_verified && actorId !== facultyId && actorRole !== "admin")) {
      return { ok: true, data: null, source: "mock" };
    }
    return { ok: true, data: faculty.availability, source: "mock" };
  }

  const { data: faculty, error: facultyError } = await supabase
    .from("faculty_profiles")
    .select("id, is_verified")
    .eq("id", facultyId)
    .maybeSingle();

  if (facultyError) return { ok: false, error: { code: facultyError.code } };
  if (!faculty || (!faculty.is_verified && actorId !== facultyId && actorRole !== "admin")) {
    return { ok: true, data: null, source: "supabase" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", facultyId)
    .maybeSingle();

  if (profileError) return { ok: false, error: { code: profileError.code } };
  if (!profile || (profile.role !== "faculty" && actorRole !== "admin")) {
    return { ok: true, data: null, source: "supabase" };
  }

  const { data, error } = await supabase
    .from("faculty_availability")
    .select("*")
    .eq("faculty_profile_id", facultyId)
    .order("day_of_week")
    .order("starts_at");

  if (error) return { ok: false, error: { code: error.code } };
  return { ok: true, data, source: "supabase" };
}
