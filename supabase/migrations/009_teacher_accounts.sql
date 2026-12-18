alter table public.memberships add column active boolean not null default true;

create or replace function private.is_member(sid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships where school_id=sid and user_id=(select auth.uid()) and active);
$$;
create or replace function private.is_admin(sid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships where school_id=sid and user_id=(select auth.uid()) and role='admin' and active);
$$;
create or replace function private.teaches_class(sid uuid,cid uuid,uid uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from public.memberships m where m.school_id=sid and m.user_id=uid and m.active)
 and exists(select 1 from public.subjects s where s.school_id=sid and s.class_id=cid
 and (s.teacher_id=uid or exists(select 1 from public.subject_co_teachers co where co.school_id=sid and co.subject_id=s.id and co.user_id=uid)));
$$;
create or replace function private.can_subject(sid uuid,sub uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_member(sid) and (private.is_admin(sid) or exists(select 1 from public.subjects s where s.school_id=sid and s.id=sub and
 (s.teacher_id=(select auth.uid()) or exists(select 1 from public.subject_co_teachers co where co.school_id=sid and co.subject_id=sub and co.user_id=(select auth.uid())))));
$$;
create or replace function private.can_class(sid uuid,cid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_admin(sid) or private.teaches_class(sid,cid,(select auth.uid()));
$$;

alter function public.school_snapshot(uuid,text) set schema private;
alter function private.school_snapshot(uuid,text) rename to teaching_snapshot;
revoke all on function private.teaching_snapshot(uuid,text) from public,anon,authenticated;
create function public.school_snapshot(p_school uuid,p_year text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_member(p_school) then raise exception 'School access denied' using errcode='42501'; end if;
 return private.teaching_snapshot(p_school,p_year);
end; $$;
revoke all on function public.school_snapshot(uuid,text) from public,anon;
grant execute on function public.school_snapshot(uuid,text) to authenticated;

create function public.set_teacher_active(p_school uuid,p_user uuid,p_active boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
 if p_active is null then raise exception 'Invalid status'; end if;
 perform 1 from public.schools where id=p_school for update;
 update public.memberships set active=p_active where school_id=p_school and user_id=p_user and role='teacher';
 if not found then raise exception 'Teacher account not found'; end if;
 if not p_active then
  update public.notification_outbox o set state='cancelled' from public.notifications n
  where o.notification_id=n.id and n.school_id=p_school and n.user_id=p_user and o.state='pending';
 end if;
 insert into public.audit_log(school_id,actor,operation,details) values(p_school,auth.uid(),case when p_active then 'activate_teacher' else 'deactivate_teacher' end,jsonb_build_object('user_id',p_user));
end; $$;
revoke all on function public.set_teacher_active(uuid,uuid,boolean) from public,anon;
grant execute on function public.set_teacher_active(uuid,uuid,boolean) to authenticated;

-- Account reset is global to an Auth user; only allow this for a teacher whose
-- account belongs exclusively to this school, never an owner or administrator.
create function public.can_reset_teacher(p_school uuid,p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_admin(p_school) and exists(select 1 from public.memberships where school_id=p_school and user_id=p_user and role='teacher')
 and not exists(select 1 from public.memberships where user_id=p_user and (school_id<>p_school or role<>'teacher'))
 and not exists(select 1 from public.platform_admins where user_id=p_user);
$$;
revoke all on function public.can_reset_teacher(uuid,uuid) from public,anon;
grant execute on function public.can_reset_teacher(uuid,uuid) to authenticated;

-- Keep existing assignments and records, but reject new assignments to inactive staff.
create function private.check_active_assignment() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
 if tg_table_name='subjects' then uid:=new.teacher_id;
  if tg_op='UPDATE' and old.teacher_id=new.teacher_id then return new; end if;
 elsif tg_table_name='classes' then uid:=new.class_master_id;
  if tg_op='UPDATE' and old.class_master_id is not distinct from uid then return new; end if;
 else uid:=new.user_id;
 end if;
 if uid is not null and not exists(select 1 from public.memberships where school_id=new.school_id and user_id=uid and active) then raise exception 'Choose an active teacher'; end if;
 return new;
end; $$;
revoke all on function private.check_active_assignment() from public,anon,authenticated;
create trigger active_subject_teacher before insert or update of teacher_id on public.subjects for each row execute function private.check_active_assignment();
create trigger active_co_teacher before insert or update of user_id on public.subject_co_teachers for each row execute function private.check_active_assignment();
create trigger active_class_master before insert or update of class_master_id on public.classes for each row execute function private.check_active_assignment();

-- Preserve inbox history but prevent new alerts to deactivated accounts.
create function private.skip_inactive_notification() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.memberships where school_id=new.school_id and user_id=new.user_id and active) then return null; end if;
 return new;
end; $$;
revoke all on function private.skip_inactive_notification() from public,anon,authenticated;
create trigger skip_inactive_notification before insert on public.notifications for each row execute function private.skip_inactive_notification();
