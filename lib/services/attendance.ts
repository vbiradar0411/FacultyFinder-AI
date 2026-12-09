import { mockPresence } from "@/lib/data/mock-faculty";

export type PresenceStatus = "present" | "not_present" | "unknown";

export type FacultyPresence = {
  faculty_profile_id: string;
  status: PresenceStatus;
  location: string | null;
  checked_in_at: string | null;
  source: "mock" | "unconfigured";
};

export interface AttendanceProvider {
  getPresence(facultyProfileId: string): Promise<FacultyPresence>;
}

class MockAttendanceProvider implements AttendanceProvider {
  async getPresence(facultyProfileId: string): Promise<FacultyPresence> {
    const presence = mockPresence.find(
      (record) => record.faculty_profile_id === facultyProfileId
    );

    return {
      faculty_profile_id: facultyProfileId,
      status: presence?.status ?? "unknown",
      location: presence?.location ?? null,
      checked_in_at: presence?.checked_in_at ?? null,
      source: "mock",
    };
  }
}

class UnconfiguredAttendanceProvider implements AttendanceProvider {
  async getPresence(facultyProfileId: string): Promise<FacultyPresence> {
    return {
      faculty_profile_id: facultyProfileId,
      status: "unknown",
      location: null,
      checked_in_at: null,
      source: "unconfigured",
    };
  }
}

export function createAttendanceProvider(): AttendanceProvider {
  if (process.env.FACULTY_ATTENDANCE_PROVIDER === "mock") {
    return new MockAttendanceProvider();
  }

  return new UnconfiguredAttendanceProvider();
}
