alter table public.classes
 add column education_type text not null default 'General' check(education_type in ('General','Technical','Commercial')),
 add column specialization text not null default '' check(length(trim(specialization))<=120);

-- Creation and classification are performed under the existing administrator
-- authorization and school transaction. Older clients continue to create general classes.
alter function public.apply_operation(uuid,jsonb) set schema private;
alter function private.apply_operation(uuid,jsonb) rename to apply_academic_operation;
revoke all on function private.apply_academic_operation(uuid,jsonb) from public,anon,authenticated;

create function public.apply_operation(p_school uuid,p_operation jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 k text:=p_operation->>'kind';
 item jsonb:=p_operation->'item';
 actor_id uuid:=auth.uid();
 class_id uuid;
 education text;
 specialty text;
begin
 if k not in ('class','class_classification') or k is null then
  perform private.apply_academic_operation(p_school,p_operation);
  return;
 end if;
 if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
 perform 1 from public.schools where id=p_school for update;
 if exists(select 1 from public.audit_log a where a.school_id=p_school and a.actor=actor_id and a.operation_id=(p_operation->>'operation_id')::uuid) then return; end if;
 class_id:=(item->>'id')::uuid;
 education:=coalesce(item->>'education_type','General');
 specialty:=trim(coalesce(item->>'specialization',''));
 if education not in ('General','Technical','Commercial') or length(specialty)>120 then raise exception 'Invalid education type or specialization'; end if;
 if k='class' then
  perform private.apply_academic_operation(p_school,p_operation);
 else
  if not exists(select 1 from public.classes c join public.schools s on s.id=c.school_id and s.year=c.academic_year where c.school_id=p_school and c.id=class_id) then raise exception 'Choose a class in the active academic year'; end if;
  insert into public.audit_log(school_id,actor,operation,operation_id,details) values(p_school,actor_id,k,(p_operation->>'operation_id')::uuid,p_operation);
 end if;
 update public.classes set education_type=education,specialization=specialty where school_id=p_school and id=class_id;
end; $$;
revoke all on function public.apply_operation(uuid,jsonb) from public,anon;
grant execute on function public.apply_operation(uuid,jsonb) to authenticated;
