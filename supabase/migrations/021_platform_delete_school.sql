-- Remove a school and its exclusive accounts in one transaction.
-- A shared login or platform owner is retained.
create function public.platform_delete_school(p_school uuid,p_confirmation text) returns void
language plpgsql security definer set search_path='' as $$
declare school_name text; member_ids uuid[]; actor_id uuid:=auth.uid();
begin
 if actor_id is null or not private.is_platform_admin() then
  raise exception 'Platform owner access required' using errcode='42501';
 end if;
 select name into school_name from public.schools where id=p_school for update;
 if not found then raise exception 'School not found'; end if;
 if p_confirmation is distinct from school_name then raise exception 'Enter the exact school name to confirm deletion'; end if;

 select coalesce(array_agg(user_id),'{}'::uuid[]) into member_ids
 from public.memberships where school_id=p_school;
 -- Serialize account cleanup against new memberships.
 perform 1 from auth.users where id=any(member_ids) order by id for update;

 delete from public.approvals where school_id=p_school;
 delete from public.audit_log where school_id=p_school;
 delete from public.subjects where school_id=p_school;
 delete from public.schools where id=p_school;

 -- Preserve identities with any remaining school or platform references.
 delete from auth.users u where u.id=any(member_ids)
  and u.id<>actor_id
  and not exists(select 1 from public.memberships m where m.user_id=u.id)
  and not exists(select 1 from public.platform_admins p where p.user_id=u.id or p.created_by=u.id)
  and not exists(select 1 from public.audit_log a where a.actor=u.id)
  and not exists(select 1 from public.marks m where m.updated_by=u.id)
  and not exists(select 1 from public.submissions s where s.submitted_by=u.id)
  and not exists(select 1 from public.approvals a where a.approved_by=u.id);

 insert into public.audit_log(school_id,actor,operation,details)
 values(null,actor_id,'platform_delete_school',jsonb_build_object('school_id',p_school,'school_name',school_name));
end $$;
revoke all on function public.platform_delete_school(uuid,text) from public,anon;
grant execute on function public.platform_delete_school(uuid,text) to authenticated;

-- Keep the deleted school's name visible in the owner's activity history.
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('public.platform_activity(int)'::regprocedure);
 updated:=replace(definition,'s.id school_id,s.name school_name','coalesce(s.id,(case when a.operation=''platform_delete_school'' then a.details->>''school_id'' end)::uuid) school_id,coalesce(s.name,case when a.operation=''platform_delete_school'' then a.details->>''school_name'' end) school_name');
 updated:=replace(updated,'a.operation=''platform_create_school''','a.operation in (''platform_create_school'',''platform_delete_school'')');
 if updated=definition then raise exception 'Platform activity projection not found'; end if;
 execute updated;
end $$;
