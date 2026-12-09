revoke select on public.faculty_presence from authenticated;
grant select (
  faculty_profile_id,
  status,
  location,
  checked_in_at,
  expires_at,
  created_at,
  updated_at
) on public.faculty_presence to authenticated;
