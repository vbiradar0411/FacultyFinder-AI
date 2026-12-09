create table public.student_queries (
  id uuid primary key default gen_random_uuid(),
  student_profile_id uuid not null references public.profiles (id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 2000),
  answer text not null check (char_length(btrim(answer)) between 1 and 12000),
  matched_faculty_ids uuid[] not null default array[]::uuid[],
  created_at timestamptz not null default now()
);

create index student_queries_student_created_idx
  on public.student_queries (student_profile_id, created_at desc);

alter table public.student_queries enable row level security;
revoke all on public.student_queries from public, anon, authenticated;

create policy "Students can read their own queries"
  on public.student_queries for select to authenticated
  using (
    student_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );

create policy "Students can create their own queries"
  on public.student_queries for insert to authenticated
  with check (
    student_profile_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'student'
    )
  );

grant select, insert on public.student_queries to authenticated;
grant all on public.student_queries to service_role;

create function public.search_faculty(
  p_query text default null,
  p_department_id uuid default null,
  p_expertise text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  department_id uuid,
  department_name text,
  title text,
  bio text,
  office_location text,
  website_url text,
  is_accepting_students boolean,
  is_verified boolean,
  expertise text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    fp.id,
    p.full_name,
    fp.department_id,
    d.name as department_name,
    fp.title,
    fp.bio,
    fp.office_location,
    fp.website_url,
    fp.is_accepting_students,
    fp.is_verified,
    coalesce(
      array_agg(distinct fe.expertise) filter (where fe.id is not null),
      array[]::text[]
    ) as expertise
  from public.faculty_profiles fp
  join public.profiles p on p.id = fp.id
  join public.departments d on d.id = fp.department_id
  left join public.faculty_expertise fe on fe.faculty_profile_id = fp.id
  where fp.is_verified
    and p.role = 'faculty'
    and (p_department_id is null or fp.department_id = p_department_id)
    and (
      p_query is null
      or btrim(p_query) = ''
      or position(lower(btrim(p_query)) in lower(p.full_name)) > 0
      or position(lower(btrim(p_query)) in lower(fp.title)) > 0
      or position(lower(btrim(p_query)) in lower(coalesce(fp.bio, ''))) > 0
      or position(lower(btrim(p_query)) in lower(d.name)) > 0
      or exists (
        select 1
        from public.faculty_expertise fex
        where fex.faculty_profile_id = fp.id
          and position(lower(btrim(p_query)) in lower(fex.expertise)) > 0
      )
    )
    and (
      p_expertise is null
      or btrim(p_expertise) = ''
      or exists (
        select 1
        from public.faculty_expertise fex
        where fex.faculty_profile_id = fp.id
          and position(lower(btrim(p_expertise)) in lower(fex.expertise)) > 0
      )
    )
  group by fp.id, p.full_name, fp.department_id, d.name, fp.title, fp.bio,
    fp.office_location, fp.website_url, fp.is_accepting_students, fp.is_verified
  order by p.full_name, fp.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.search_faculty(text, uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.search_faculty(text, uuid, text, integer, integer)
  to authenticated;
