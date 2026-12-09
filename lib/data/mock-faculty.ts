import type { FacultyAvailability, FacultyDirectoryRecord } from "@/lib/services/faculty-types";

const sampleAvailability: FacultyAvailability[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    faculty_profile_id: "11111111-1111-4111-8111-111111111111",
    day_of_week: 2,
    starts_at: "10:00:00",
    ends_at: "11:00:00",
    meeting_type: "in_person",
    room_id: null,
    location: "Sample Building A, Room 101",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    faculty_profile_id: "22222222-2222-4222-8222-222222222222",
    day_of_week: 4,
    starts_at: "14:00:00",
    ends_at: "15:00:00",
    meeting_type: "either",
    room_id: null,
    location: "Sample Building B, Room 204",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

export const mockFaculty: FacultyDirectoryRecord[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    full_name: "Dr. Example Faculty One",
    department_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    department_name: "Computer Science (Sample)",
    title: "Associate Professor",
    bio: "Mock profile for API testing. This is not official GNDEC Bidar data.",
    office_location: "Sample Building A, Room 101",
    website_url: null,
    is_accepting_students: true,
    is_verified: true,
    expertise: ["machine learning", "data systems"],
    availability: [sampleAvailability[0]],
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    full_name: "Prof. Example Faculty Two",
    department_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    department_name: "Electrical Engineering (Sample)",
    title: "Professor",
    bio: "Mock profile for API testing. This is not official GNDEC Bidar data.",
    office_location: "Sample Building B, Room 204",
    website_url: null,
    is_accepting_students: false,
    is_verified: true,
    expertise: ["embedded systems", "signal processing"],
    availability: [sampleAvailability[1]],
  },
];

export const mockPresence = [
  {
    faculty_profile_id: "11111111-1111-4111-8111-111111111111",
    status: "present" as const,
    location: "Sample Building A, Room 101",
    checked_in_at: "2026-01-01T10:00:00.000Z",
  },
  {
    faculty_profile_id: "22222222-2222-4222-8222-222222222222",
    status: "not_present" as const,
    location: null,
    checked_in_at: null,
  },
];
