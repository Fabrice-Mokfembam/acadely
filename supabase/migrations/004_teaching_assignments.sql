create table public.subject_co_teachers (
  school_id uuid not null,
  subject_id uuid not null,
  user_id uuid not null,
  primary key (school_id, subject_id, user_id),
  foreign key (school_id, subject_id) references public.subjects(school_id, id) on delete cascade,
  foreign key (school_id, user_id) references public.memberships(school_id, user_id) on delete cascade
);
create index subject_co_teachers_by_member on public.subject_co_teachers(school_id, user_id);
alter table public.subject_co_teachers enable row level security;
revoke all on public.subject_co_teachers from public, anon, authenticated;

alter table public.classes add column class_master_id uuid;
alter table public.classes add foreign key (school_id, class_master_id)
  references public.memberships(school_id, user_id) on delete set null (class_master_id);
create index classes_by_class_master on public.classes(school_id, class_master_id) where class_master_id is not null;

create function private.teaches_class(sid uuid, cid uuid, uid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.subjects s where s.school_id = sid and s.class_id = cid
    and (s.teacher_id = uid or exists (
      select 1 from public.subject_co_teachers co where co.school_id = sid and co.subject_id = s.id and co.user_id = uid
    ))
  );
$$;
revoke all on function private.teaches_class(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function private.can_subject(sid uuid, sub uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin(sid) or exists (
    select 1 from public.subjects s where s.school_id = sid and s.id = sub
    and (s.teacher_id = (select auth.uid()) or exists (
      select 1 from public.subject_co_teachers co where co.school_id = sid and co.subject_id = sub and co.user_id = (select auth.uid())
    ))
  );
$$;

create or replace function private.can_class(sid uuid, cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin(sid) or private.teaches_class(sid, cid, (select auth.uid()));
$$;

alter function public.apply_operation(uuid, jsonb) set schema private;
alter function private.apply_operation(uuid, jsonb) rename to apply_school_operation;
revoke all on function private.apply_school_operation(uuid, jsonb) from public, anon, authenticated;

create function public.apply_operation(p_school uuid, p_operation jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  operation_kind text := p_operation->>'kind';
  item jsonb := p_operation->'item';
  subject_row public.subjects;
  target_class uuid;
  primary_teacher uuid;
  master uuid;
  co_teachers uuid[];
begin
  if not private.is_member(p_school) then raise exception 'School access denied'; end if;
  perform 1 from public.schools where id = p_school for update;
  if exists (select 1 from public.audit_log where school_id = p_school and audit_log.actor = actor_id
      and operation_id = (p_operation->>'operation_id')::uuid) then return; end if;

  if operation_kind in ('assign_subject_teachers', 'assign_class_master') then
    if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
    if operation_kind = 'assign_subject_teachers' then
      select * into subject_row from public.subjects where school_id = p_school and id = (item->>'id')::uuid;
      target_class := subject_row.class_id;
    else
      target_class := (item->>'class_id')::uuid;
    end if;
    if not exists (select 1 from public.classes c join public.schools s on s.id = c.school_id
      where c.school_id = p_school and c.id = target_class and c.academic_year = s.year) then
      raise exception 'Choose a class in the active academic year';
    end if;

    if operation_kind = 'assign_subject_teachers' then
      primary_teacher := (item->>'teacher_id')::uuid;
      select array(select distinct value::uuid from jsonb_array_elements_text(coalesce(item->'co_teacher_ids', '[]'::jsonb))
        where value::uuid <> primary_teacher) into co_teachers;
      if primary_teacher is null or exists (
        select 1 from unnest(array_prepend(primary_teacher, co_teachers)) as selected(user_id)
        where not exists (select 1 from public.memberships m where m.school_id = p_school and m.user_id = selected.user_id and m.role = 'teacher')
      ) then raise exception 'Choose teachers from this school'; end if;
      update public.subjects set teacher_id = primary_teacher where school_id = p_school and id = subject_row.id;
      delete from public.subject_co_teachers where school_id = p_school and subject_id = subject_row.id;
      insert into public.subject_co_teachers(school_id, subject_id, user_id)
        select p_school, subject_row.id, user_id from unnest(co_teachers) as selected(user_id);
    else
      master := (item->>'teacher_id')::uuid;
      if master is not null and (
        not exists (select 1 from public.memberships m where m.school_id = p_school and m.user_id = master and m.role = 'teacher')
        or not private.teaches_class(p_school, target_class, master)
      ) then raise exception 'The class master or mistress must teach a subject in this class'; end if;
      update public.classes set class_master_id = master where school_id = p_school and id = target_class;
    end if;
    insert into public.audit_log(school_id, actor, operation, operation_id, details)
      values (p_school, actor_id, operation_kind, (p_operation->>'operation_id')::uuid, p_operation);
  else
    if operation_kind = 'update_subject' then
      select * into subject_row from public.subjects where school_id = p_school and id = (item->>'id')::uuid;
      -- Curriculum editing preserves the current assignment, even from an older client.
      if subject_row.id is not null then
        p_operation := jsonb_set(p_operation, '{item,teacher_id}', to_jsonb(subject_row.teacher_id));
      end if;
    elsif operation_kind = 'submit' and private.can_subject(p_school, (p_operation->>'subject_id')::uuid) and exists (
      select 1 from public.submissions where school_id = p_school and subject_id = (p_operation->>'subject_id')::uuid
        and sequence = (p_operation->>'sequence')::int and status = 'submitted'
    ) then raise exception 'Submission is already locked'; end if;
    perform private.apply_school_operation(p_school, p_operation);
    if operation_kind = 'delete_subject' then target_class := (item->>'class_id')::uuid; end if;
    if operation_kind = 'approve' then
      update public.approvals a set school_snapshot = a.school_snapshot || jsonb_build_object('report_class_master_name', m.name)
      from public.classes c left join public.memberships m on m.school_id = c.school_id and m.user_id = c.class_master_id
      where a.school_id = p_school and a.class_id = (p_operation->>'class_id')::uuid
        and a.term = (p_operation->>'term')::int and c.school_id = a.school_id and c.id = a.class_id;
    end if;
  end if;

  -- Replacing or deleting the last subject for a class master vacates the role.
  if operation_kind in ('assign_subject_teachers', 'delete_subject') then
    update public.classes c set class_master_id = null
      where c.school_id = p_school and c.id = target_class and c.class_master_id is not null
      and not private.teaches_class(p_school, c.id, c.class_master_id);
  end if;
end;
$$;
revoke all on function public.apply_operation(uuid, jsonb) from public, anon;
grant execute on function public.apply_operation(uuid, jsonb) to authenticated;

alter function public.school_snapshot(uuid, text) set schema private;
alter function private.school_snapshot(uuid, text) rename to base_school_snapshot;
revoke all on function private.base_school_snapshot(uuid, text) from public, anon, authenticated;

create function public.school_snapshot(p_school uuid, p_year text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  snapshot jsonb := private.base_school_snapshot(p_school, p_year);
  snapshot_year text := snapshot->'school'->>'year';
  viewer uuid := auth.uid();
  admin boolean := snapshot->>'role' = 'admin';
  assignments jsonb;
  progress jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('subject_id', co.subject_id, 'user_id', co.user_id)), '[]'::jsonb)
    into assignments from public.subject_co_teachers co
    join public.subjects s on s.school_id = co.school_id and s.id = co.subject_id
    join public.classes c on c.school_id = s.school_id and c.id = s.class_id
    where co.school_id = p_school and c.academic_year = snapshot_year and (admin or co.user_id = viewer);

  select coalesce(jsonb_agg(jsonb_build_object(
    'class_id', c.id, 'class_master_id', c.class_master_id, 'class_master_name', master.name,
    'approved_terms', array(select a.term from public.approvals a where a.school_id = p_school and a.class_id = c.id order by a.term),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name,
        'teachers', (select jsonb_agg(jsonb_build_object('name', m.name, 'email', m.email) order by m.name)
          from public.memberships m where m.school_id = p_school
          and (m.user_id = s.teacher_id or exists (select 1 from public.subject_co_teachers co
            where co.school_id = p_school and co.subject_id = s.id and co.user_id = m.user_id))),
        'submissions', coalesce((select jsonb_object_agg(su.sequence, su.status)
          from public.submissions su where su.school_id = p_school and su.subject_id = s.id), '{}'::jsonb)
      ) order by s.name) from public.subjects s where s.school_id = p_school and s.class_id = c.id
    ), '[]'::jsonb)
  ) order by c.name), '[]'::jsonb) into progress
  from public.classes c left join public.memberships master on master.school_id = c.school_id and master.user_id = c.class_master_id
  where c.school_id = p_school and c.academic_year = snapshot_year
    and (admin or (c.class_master_id = viewer and private.teaches_class(p_school, c.id, viewer)));
  return snapshot || jsonb_build_object('co_teachers', assignments, 'class_progress', progress);
end;
$$;
revoke all on function public.school_snapshot(uuid, text) from public, anon;
grant execute on function public.school_snapshot(uuid, text) to authenticated;
