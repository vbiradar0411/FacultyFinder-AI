create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  role text not null default 'student' check (role in ('student', 'faculty', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faculty_profiles (
  id uuid primary key references public.profiles (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  bio text check (bio is null or char_length(bio) <= 5000),
  office_location text check (
    office_location is null or char_length(office_location) <= 200
  ),
  website_url text check (
    website_url is null
    or (char_length(website_url) <= 2048 and website_url ~ '^https?://')
  ),
  is_accepting_students boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.faculty_expertise (
  id uuid primary key default gen_random_uuid(),
  faculty_profile_id uuid not null references public.faculty_profiles (id) on delete cascade,
  expertise text not null check (char_length(btrim(expertise)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.campus_buildings (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  code text not null check (char_length(btrim(code)) between 1 and 32),
  address text check (address is null or char_length(address) <= 300),
  created_at timestamptz not null default now()
);

create table public.campus_rooms (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.campus_buildings (id) on delete cascade,
  room_number text not null check (char_length(btrim(room_number)) between 1 and 32),
  capacity integer check (capacity is null or capacity > 0),
  created_at timestamptz not null default now(),
  unique (building_id, room_number)
);

create table public.faculty_availability (
  id uuid primary key default gen_random_uuid(),
  faculty_profile_id uuid not null references public.faculty_profiles (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  meeting_type text not null default 'in_person'
    check (meeting_type in ('in_person', 'virtual', 'either')),
  room_id uuid references public.campus_rooms (id) on delete set null,
  location text check (location is null or char_length(location) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.student_saved_faculty (
  student_profile_id uuid not null references public.profiles (id) on delete cascade,
  faculty_profile_id uuid not null references public.faculty_profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_profile_id, faculty_profile_id)
);

create table public.faculty_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_profile_id uuid not null references public.profiles (id) on delete cascade,
  reported_faculty_profile_id uuid not null references public.faculty_profiles (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 120),
  details text check (details is null or char_length(details) <= 4000),
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'dismissed')),
  reviewed_by_profile_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index faculty_expertise_faculty_text_uidx
  on public.faculty_expertise (faculty_profile_id, lower(btrim(expertise)));
create unique index campus_buildings_code_uidx
  on public.campus_buildings (lower(btrim(code)));
create index faculty_profiles_department_id_idx
  on public.faculty_profiles (department_id);
create index faculty_availability_faculty_day_idx
  on public.faculty_availability (faculty_profile_id, day_of_week, starts_at);
create index faculty_availability_room_id_idx
  on public.faculty_availability (room_id);
create index student_saved_faculty_faculty_profile_id_idx
  on public.student_saved_faculty (faculty_profile_id);
create index faculty_reports_reported_faculty_created_idx
  on public.faculty_reports (reported_faculty_profile_id, created_at desc);
create index faculty_reports_reporter_created_idx
  on public.faculty_reports (reporter_profile_id, created_at desc);
create index faculty_reports_status_created_idx
  on public.faculty_reports (status, created_at desc);
create index faculty_reports_reviewed_by_profile_id_idx
  on public.faculty_reports (reviewed_by_profile_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger faculty_profiles_set_updated_at
before update on public.faculty_profiles
for each row execute function public.set_updated_at();

create trigger faculty_availability_set_updated_at
before update on public.faculty_availability
for each row execute function public.set_updated_at();

create trigger faculty_reports_set_updated_at
before update on public.faculty_reports
for each row execute function public.set_updated_at();

create function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' and new.role <> 'student' then
      raise exception 'New profiles must use the student role';
    end if;

    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Profile roles can only be changed by a trusted server';
    end if;
  end if;

  return new;
end;
$$;

create trigger profiles_prevent_role_escalation
before insert or update on public.profiles
for each row execute function public.prevent_profile_role_escalation();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  supplied_name text;
begin
  supplied_name := pg_catalog.left(
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.split_part(new.email, '@', 1), ''),
      'New user'
    ),
    120
  );

  insert into public.profiles (id, full_name)
  values (new.id, supplied_name);

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.faculty_profiles enable row level security;
alter table public.faculty_expertise enable row level security;
alter table public.faculty_availability enable row level security;
alter table public.campus_buildings enable row level security;
alter table public.campus_rooms enable row level security;
alter table public.student_saved_faculty enable row level security;
alter table public.faculty_reports enable row level security;

create policy "Signed-in users can read profiles"
  on public.profiles for select to authenticated using (true);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Signed-in users can read departments"
  on public.departments for select to authenticated using (true);

create policy "Signed-in users can read faculty profiles"
  on public.faculty_profiles for select to authenticated using (true);
create policy "Faculty can create their own faculty profile"
  on public.faculty_profiles for insert to authenticated
  with check (
    id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );
create policy "Faculty can update their own faculty profile"
  on public.faculty_profiles for update to authenticated
  using (
    id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  )
  with check (
    id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );

create policy "Signed-in users can read faculty expertise"
  on public.faculty_expertise for select to authenticated using (true);
create policy "Faculty can add their own expertise"
  on public.faculty_expertise for insert to authenticated
  with check (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );
create policy "Faculty can update their own expertise"
  on public.faculty_expertise for update to authenticated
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
create policy "Faculty can remove their own expertise"
  on public.faculty_expertise for delete to authenticated
  using (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );

create policy "Signed-in users can read faculty availability"
  on public.faculty_availability for select to authenticated using (true);
create policy "Faculty can add their own availability"
  on public.faculty_availability for insert to authenticated
  with check (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );
create policy "Faculty can update their own availability"
  on public.faculty_availability for update to authenticated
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
create policy "Faculty can remove their own availability"
  on public.faculty_availability for delete to authenticated
  using (
    faculty_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'faculty'
    )
  );

create policy "Signed-in users can read campus buildings"
  on public.campus_buildings for select to authenticated using (true);
create policy "Signed-in users can read campus rooms"
  on public.campus_rooms for select to authenticated using (true);

create policy "Students can read their saved faculty"
  on public.student_saved_faculty for select to authenticated
  using (
    student_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );
create policy "Students can save faculty"
  on public.student_saved_faculty for insert to authenticated
  with check (
    student_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );
create policy "Students can remove saved faculty"
  on public.student_saved_faculty for delete to authenticated
  using (
    student_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );

create policy "Reporters and admins can read faculty reports"
  on public.faculty_reports for select to authenticated
  using (
    reporter_profile_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );
create policy "Signed-in users can report faculty"
  on public.faculty_reports for insert to authenticated
  with check (
    reporter_profile_id = (select auth.uid())
    and status = 'open'
    and reviewed_by_profile_id is null
  );
create policy "Admins can review faculty reports"
  on public.faculty_reports for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    and (reviewed_by_profile_id is null or reviewed_by_profile_id = (select auth.uid()))
  );

revoke all on public.profiles, public.departments, public.faculty_profiles,
  public.faculty_expertise, public.faculty_availability, public.campus_buildings,
  public.campus_rooms, public.student_saved_faculty, public.faculty_reports
  from public, anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.departments, public.campus_buildings, public.campus_rooms to authenticated;
grant select, insert, update on public.faculty_profiles to authenticated;
grant select, insert, update, delete on public.faculty_expertise, public.faculty_availability to authenticated;
grant select, insert, delete on public.student_saved_faculty to authenticated;
grant select, insert, update on public.faculty_reports to authenticated;

grant all on public.profiles, public.departments, public.faculty_profiles,
  public.faculty_expertise, public.faculty_availability, public.campus_buildings,
  public.campus_rooms, public.student_saved_faculty, public.faculty_reports
  to service_role;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.prevent_profile_role_escalation() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
