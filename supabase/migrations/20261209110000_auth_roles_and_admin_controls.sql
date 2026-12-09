alter table public.faculty_profiles
  add column is_verified boolean not null default false;

create function public.prevent_untrusted_faculty_verification_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor_role text;
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      if new.is_verified then
        select p.role into actor_role
        from public.profiles p
        where p.id = auth.uid();

        if actor_role is distinct from 'admin' then
          raise exception 'Only administrators can change faculty verification';
        end if;
      end if;
    elsif tg_op = 'UPDATE' then
      if new.is_verified is distinct from old.is_verified then
        select p.role into actor_role
        from public.profiles p
        where p.id = auth.uid();

        if actor_role is distinct from 'admin' then
          raise exception 'Only administrators can change faculty verification';
        end if;
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger faculty_profiles_prevent_untrusted_verification_changes
before insert or update on public.faculty_profiles
for each row execute function public.prevent_untrusted_faculty_verification_changes();

create policy "Admins can update faculty profiles"
  on public.faculty_profiles for update to authenticated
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
  );

create policy "Admins can manage campus buildings"
  on public.campus_buildings for all to authenticated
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
  );

create policy "Admins can manage campus rooms"
  on public.campus_rooms for all to authenticated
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
  );

grant insert, update, delete on public.campus_buildings, public.campus_rooms to authenticated;

revoke all on function public.prevent_untrusted_faculty_verification_changes()
  from public, anon, authenticated;
