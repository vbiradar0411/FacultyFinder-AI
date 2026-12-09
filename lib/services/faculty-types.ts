export type FacultyAvailability = {
  id: string;
  faculty_profile_id: string;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  meeting_type: "in_person" | "virtual" | "either";
  room_id: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
};

export type FacultyDirectoryRecord = {
  id: string;
  full_name: string;
  department_id: string;
  department_name: string;
  title: string;
  bio: string | null;
  office_location: string | null;
  website_url: string | null;
  is_accepting_students: boolean;
  is_verified: boolean;
  expertise: string[];
  availability: FacultyAvailability[];
};

export type FacultySearchRecord = Omit<FacultyDirectoryRecord, "availability">;

export type FacultySearchFilters = {
  query: string | null;
  departmentId: string | null;
  expertise: string | null;
  limit: number;
  offset: number;
};

export type ServiceResult<T> =
  | { ok: true; data: T; source: "supabase" | "mock" | "gemini" }
  | { ok: false; error: { code: string } };
