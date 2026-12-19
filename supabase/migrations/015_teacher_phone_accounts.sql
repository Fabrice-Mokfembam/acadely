alter table public.memberships add column phone_number text check(phone_number is null or phone_number ~ '^\+[1-9][0-9]{7,14}$');

create or replace function public.notification_preferences(p_school uuid,p_user uuid,p_number text,p_whatsapp boolean,p_email boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_member(p_school) or (p_user is distinct from auth.uid() and not private.is_admin(p_school)) then raise exception 'Access denied'; end if;
 if coalesce(p_whatsapp,false) and nullif(trim(p_number),'') is null then raise exception 'Enter a WhatsApp number'; end if;
 update public.memberships set whatsapp_number=nullif(trim(p_number),''),whatsapp_opt_in=coalesce(p_whatsapp,false),email_notifications=coalesce(p_email,false) and email<>''
 where school_id=p_school and user_id=p_user;
 if not found then raise exception 'Unknown member'; end if;
end; $$;

create or replace function private.teaching_snapshot(p_school uuid, p_year text default null) returns jsonb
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
        'teachers', (select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'email', m.email, 'phone_number', m.phone_number) order by m.name)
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

create or replace function public.platform_school_members(p_school uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_platform_admin() then raise exception 'Platform owner access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'name',m.name,'email',m.email,'phone_number',m.phone_number,'role',m.role,'active',m.active,'assigned_classes',(
  select count(distinct s.class_id) from public.subjects s join public.classes c on c.id=s.class_id and c.school_id=s.school_id join public.schools sc on sc.id=c.school_id and sc.year=c.academic_year
  where s.school_id=p_school and (s.teacher_id=m.user_id or exists(select 1 from public.subject_co_teachers co where co.school_id=s.school_id and co.subject_id=s.id and co.user_id=m.user_id))
 )) order by m.role,m.name) from public.memberships m where m.school_id=p_school),'[]'::jsonb);
end; $$;
