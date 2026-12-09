import type { PresenceStatus, FacultyPresence } from "@/lib/services/attendance";

export function normalizePresence(
  facultyProfileId: string,
  data: {
    status: PresenceStatus;
    location: string | null;
    checked_in_at: string | null;
    expires_at: string | null;
  },
  source: "mock" | "unconfigured",
  now = Date.now()
): FacultyPresence {
  const expirationTime = data.expires_at ? Date.parse(data.expires_at) : null;
  const expired =
    expirationTime !== null && Number.isFinite(expirationTime) && expirationTime <= now;

  if (expired) {
    return {
      faculty_profile_id: facultyProfileId,
      status: "unknown",
      location: null,
      checked_in_at: null,
      expires_at: data.expires_at,
      expired: true,
      source,
    };
  }

  return {
    faculty_profile_id: facultyProfileId,
    status: data.status,
    location: data.location,
    checked_in_at: data.checked_in_at,
    expires_at: data.expires_at,
    expired: false,
    source,
  };
}
