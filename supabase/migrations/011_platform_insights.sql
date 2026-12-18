create index if not exists audit_log_school_activity on public.audit_log(school_id,created_at desc);

create function public.platform_insights() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.is_platform_admin() then raise exception 'Platform owner access required' using errcode='42501'; end if;
 with active_classes as (
  select c.* from public.classes c join public.schools s on s.id=c.school_id and s.year=c.academic_year
 ), roster as (
  select st.school_id,count(*) students from public.students st join active_classes c on c.school_id=st.school_id and c.id=st.class_id group by st.school_id
 ), curriculum as (
  select sb.school_id,count(*) subjects from public.subjects sb join active_classes c on c.school_id=sb.school_id and c.id=sb.class_id group by sb.school_id
 ), staff as (
  select school_id,count(*) filter(where active) active_teachers,count(*) filter(where not active) inactive_teachers from public.memberships where role='teacher' group by school_id
 ), submissions as (
  select sb.school_id,su.sequence,count(*) submitted from public.submissions su join public.subjects sb on sb.school_id=su.school_id and sb.id=su.subject_id join active_classes c on c.school_id=sb.school_id and c.id=sb.class_id where su.status='submitted' group by sb.school_id,su.sequence
 ), reports as (
  select a.school_id,a.term,count(*) approved_classes,sum(jsonb_array_length(a.results)) approved_reports from public.approvals a join active_classes c on c.school_id=a.school_id and c.id=a.class_id group by a.school_id,a.term
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'school_id',s.id,'classes',(select count(*) from active_classes c where c.school_id=s.id),
  'students',coalesce(r.students,0),'subjects',coalesce(cu.subjects,0),
  'active_teachers',coalesce(st.active_teachers,0),'inactive_teachers',coalesce(st.inactive_teachers,0),
  'last_activity_at',(select max(a.created_at) from public.audit_log a where a.school_id=s.id),
  'sequence_submissions',coalesce((select jsonb_object_agg(sequence,submitted) from submissions where school_id=s.id),'{}'::jsonb),
  'term_reports',coalesce((select jsonb_object_agg(term,jsonb_build_object('classes',approved_classes,'reports',approved_reports)) from reports where school_id=s.id),'{}'::jsonb)
 ) order by s.created_at desc),'[]'::jsonb) into result
 from public.schools s left join roster r on r.school_id=s.id left join curriculum cu on cu.school_id=s.id left join staff st on st.school_id=s.id;
 return result;
end; $$;

create function public.platform_school_members(p_school uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_platform_admin() then raise exception 'Platform owner access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'name',m.name,'email',m.email,'role',m.role,'active',m.active,'assigned_classes',(
  select count(distinct s.class_id) from public.subjects s join public.classes c on c.id=s.class_id and c.school_id=s.school_id join public.schools sc on sc.id=c.school_id and sc.year=c.academic_year
  where s.school_id=p_school and (s.teacher_id=m.user_id or exists(select 1 from public.subject_co_teachers co where co.school_id=s.school_id and co.subject_id=s.id and co.user_id=m.user_id))
 )) order by m.role,m.name) from public.memberships m where m.school_id=p_school),'[]'::jsonb);
end; $$;

create function public.platform_can_reset_school_admin(p_school uuid,p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_platform_admin()
 and exists(select 1 from public.memberships where school_id=p_school and user_id=p_user and role='admin')
 and not exists(select 1 from public.platform_admins where user_id=p_user)
 and not exists(select 1 from public.memberships where user_id=p_user and school_id<>p_school);
$$;
revoke all on function public.platform_insights(),public.platform_school_members(uuid),public.platform_can_reset_school_admin(uuid,uuid) from public,anon;
grant execute on function public.platform_insights(),public.platform_school_members(uuid),public.platform_can_reset_school_admin(uuid,uuid) to authenticated;
