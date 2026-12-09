export type AppRole = "student" | "faculty" | "admin";

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        {
          id: string;
          full_name: string;
          role: AppRole;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          full_name: string;
          role?: AppRole;
          created_at?: string;
          updated_at?: string;
        }
      >;
      departments: Table<
        { id: string; name: string; slug: string; created_at: string },
        { id?: string; name: string; slug: string; created_at?: string }
      >;
      faculty_profiles: Table<
        {
          id: string;
          department_id: string;
          title: string;
          bio: string | null;
          office_location: string | null;
          website_url: string | null;
          is_accepting_students: boolean;
          is_verified: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          department_id: string;
          title: string;
          bio?: string | null;
          office_location?: string | null;
          website_url?: string | null;
          is_accepting_students?: boolean;
          is_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        }
      >;
      faculty_expertise: Table<
        {
          id: string;
          faculty_profile_id: string;
          expertise: string;
          created_at: string;
        },
        {
          id?: string;
          faculty_profile_id: string;
          expertise: string;
          created_at?: string;
        }
      >;
      faculty_availability: Table<
        {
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
        },
        {
          id?: string;
          faculty_profile_id: string;
          day_of_week: number;
          starts_at: string;
          ends_at: string;
          meeting_type?: "in_person" | "virtual" | "either";
          room_id?: string | null;
          location?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      campus_buildings: Table<
        {
          id: string;
          name: string;
          code: string;
          address: string | null;
          created_at: string;
        },
        {
          id?: string;
          name: string;
          code: string;
          address?: string | null;
          created_at?: string;
        }
      >;
      campus_rooms: Table<
        {
          id: string;
          building_id: string;
          room_number: string;
          capacity: number | null;
          created_at: string;
        },
        {
          id?: string;
          building_id: string;
          room_number: string;
          capacity?: number | null;
          created_at?: string;
        }
      >;
      faculty_presence: Table<
        {
          faculty_profile_id: string;
          status: "present" | "not_present" | "unknown";
          location: string | null;
          checked_in_at: string | null;
          expires_at: string | null;
          latitude: number | null;
          longitude: number | null;
          created_at: string;
          updated_at: string;
        },
        {
          faculty_profile_id: string;
          status?: "present" | "not_present" | "unknown";
          location?: string | null;
          checked_in_at?: string | null;
          expires_at?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      student_saved_faculty: Table<
        {
          student_profile_id: string;
          faculty_profile_id: string;
          created_at: string;
        },
        {
          student_profile_id: string;
          faculty_profile_id: string;
          created_at?: string;
        }
      >;
      faculty_reports: Table<
        {
          id: string;
          reporter_profile_id: string;
          reported_faculty_profile_id: string;
          reason: string;
          details: string | null;
          status: "open" | "under_review" | "resolved" | "dismissed";
          reviewed_by_profile_id: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          reporter_profile_id: string;
          reported_faculty_profile_id: string;
          reason: string;
          details?: string | null;
          status?: "open" | "under_review" | "resolved" | "dismissed";
          reviewed_by_profile_id?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      student_queries: Table<
        {
          id: string;
          student_profile_id: string;
          question: string;
          answer: string;
          matched_faculty_ids: string[];
          created_at: string;
        },
        {
          id?: string;
          student_profile_id: string;
          question: string;
          answer: string;
          matched_faculty_ids?: string[];
          created_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      search_faculty: {
        Args: {
          p_query?: string | null;
          p_department_id?: string | null;
          p_expertise?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Array<{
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
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
