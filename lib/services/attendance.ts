import type { SupabaseClient } from "@supabase/supabase-js";
import { mockPresence } from "@/lib/data/mock-faculty";
import type { Database } from "@/lib/supabase/database.types";
import { normalizePresence } from "@/lib/services/presence-status";

export type PresenceStatus = "present" | "not_present" | "unknown";

export type FacultyPresence = {
  faculty_profile_id: string;
  status: PresenceStatus;
  location: string | null;
  checked_in_at: string | null;
  expires_at: string | null;
  expired: boolean;
  source: "mock" | "unconfigured";
};

export type AttendanceResult =
  | { ok: true; presence: FacultyPresence }
  | { ok: false; error: { code: string } };

export interface AttendanceProvider {
  getPresence(
    facultyProfileId: string,
    supabase?: SupabaseClient<Database>
  ): Promise<AttendanceResult>;
}

class MockAttendanceProvider implements AttendanceProvider {
  async getPresence(
    facultyProfileId: string,
    supabase?: SupabaseClient<Database>
  ): Promise<AttendanceResult> {
    if (supabase) {
      const { data, error } = await supabase
        .from("faculty_presence")
        .select("status, location, checked_in_at, expires_at")
        .eq("faculty_profile_id", facultyProfileId)
        .maybeSingle();

      if (error) return { ok: false, error: { code: error.code } };
      if (data) {
        return { ok: true, presence: normalizePresence(facultyProfileId, data, "mock") };
      }
    }

    const presence = mockPresence.find(
      (record) => record.faculty_profile_id === facultyProfileId
    );

    return {
      ok: true,
      presence: {
        faculty_profile_id: facultyProfileId,
        status: presence?.status ?? "unknown",
        location: presence?.location ?? null,
        checked_in_at: presence?.checked_in_at ?? null,
        expires_at: null,
        expired: false,
        source: "mock",
      },
    };
  }
}

class UnconfiguredAttendanceProvider implements AttendanceProvider {
  async getPresence(
    facultyProfileId: string,
    supabase?: SupabaseClient<Database>
  ): Promise<AttendanceResult> {
    if (supabase) {
      const { data, error } = await supabase
        .from("faculty_presence")
        .select("status, location, checked_in_at, expires_at")
        .eq("faculty_profile_id", facultyProfileId)
        .maybeSingle();

      if (error) return { ok: false, error: { code: error.code } };
      if (data) {
        return { ok: true, presence: normalizePresence(facultyProfileId, data, "unconfigured") };
      }
    }

    return {
      ok: true,
      presence: {
        faculty_profile_id: facultyProfileId,
        status: "unknown",
        location: null,
        checked_in_at: null,
        expires_at: null,
        expired: false,
        source: "unconfigured",
      },
    };
  }
}

export function createAttendanceProvider(): AttendanceProvider {
  if (process.env.FACULTY_ATTENDANCE_PROVIDER === "mock") {
    return new MockAttendanceProvider();
  }

  return new UnconfiguredAttendanceProvider();
}
