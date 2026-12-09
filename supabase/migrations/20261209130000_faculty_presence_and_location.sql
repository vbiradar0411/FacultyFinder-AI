create table public.faculty_presence (
  faculty_profile_id uuid primary key
    references public.faculty_profiles (id) on delete cascade,
  status text not null default 'unknown'
    check (status in ('present', 'not_present', 'unknown')),
  location text check (location is null or char_length(location) <= 200),
  checked_in_at timestamptz,
  expires_at timestamptz,
  latitude double precision check (latitude is null or (latitude >= -90 and latitude <= 90)),
  longitude double precision check (longitude is null or (longitude >= -180 and longitude <= 180)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger faculty_presence_set_updated_at
before update on public.faculty_presence
for each row execute function public.set_updated_at();

alter table public.faculty_presence enable row level security;

create policy "Signed-in users can read faculty presence"
  on public.faculty_presence for select to authenticated using (true);

create policy "Faculty can manage their own presence"
  on public.faculty_presence for all to authenticated
  using (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  )
  with check (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );

grant select, insert, update, delete on public.faculty_presence to authenticated;
grant all on public.faculty_presence to service_role;
