-- Reopen all assessments in the selected classes and term in one transaction.
alter function public.apply_operation(uuid,jsonb) set schema private;
alter function private.apply_operation(uuid,jsonb) rename to apply_class_reopen_operation;
revoke all on function private.apply_class_reopen_operation(uuid,jsonb) from public,anon,authenticated;

create function public.apply_operation(p_school uuid,p_operation jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 k text:=p_operation->>'kind';
 trm int;
 yr text;
 ids uuid[];
 periods int[];
begin
 if k is distinct from 'reopen_class' then
  perform private.apply_class_reopen_operation(p_school,p_operation);
  return;
 end if;
 if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
 select year into yr from public.schools where id=p_school for update;
 if exists(select 1 from public.audit_log where school_id=p_school and actor=auth.uid() and operation_id=(p_operation->>'operation_id')::uuid) then return; end if;
 trm:=(p_operation->>'term')::int;
 select array_agg(distinct value::uuid) into ids
 from jsonb_array_elements_text(coalesce(p_operation->'class_ids',jsonb_build_array(p_operation->>'class_id')));
 if trm is null or trm not between 1 and 3 or coalesce(cardinality(ids),0)=0
 or exists(select 1 from unnest(ids) as chosen(id) where not exists(
  select 1 from public.classes c where c.id=chosen.id and c.school_id=p_school and c.academic_year=yr
 )) then raise exception 'Invalid class or term'; end if;
 periods:=case when private.assessment_structure(p_school,yr)='pre_evaluation'
  then array[trm*2-1,trm*2,trm*2+5,trm*2+6] else array[trm*2-1,trm*2] end;

 -- Record reopenings for previously submitted assessments and assessments with
 -- marks which had been locked by a class approval.
 insert into public.submissions(school_id,subject_id,sequence,status,note,submitted_by)
 select p_school,s.id,q.seq,'returned','Class results reopened for correction.',auth.uid()
 from public.subjects s cross join unnest(periods) q(seq)
 where s.school_id=p_school and s.class_id=any(ids) and (
  exists(select 1 from public.submissions su where su.school_id=p_school and su.subject_id=s.id and su.sequence=q.seq and su.status='submitted')
  or (
   (exists(select 1 from public.approvals a where a.school_id=p_school and a.class_id=s.class_id and a.term=trm)
    or exists(select 1 from public.approval_assessment_locks l where l.school_id=p_school and l.subject_id=s.id and l.sequence=q.seq))
   and exists(select 1 from public.marks m where m.school_id=p_school and m.subject_id=s.id and m.sequence=q.seq)
  )
 )
 on conflict(school_id,subject_id,sequence) do update set status='returned',note=excluded.note,updated_at=now()
 where public.submissions.status<>'returned';

 delete from public.approval_assessment_locks l using public.subjects s
 where l.school_id=p_school and s.school_id=p_school and l.subject_id=s.id and s.class_id=any(ids) and l.sequence=any(periods);
 delete from public.approvals where school_id=p_school and class_id=any(ids) and (term=trm or term=3);
 insert into public.audit_log(school_id,actor,operation,operation_id,details)
 values(p_school,auth.uid(),k,(p_operation->>'operation_id')::uuid,p_operation);
end; $$;
revoke all on function public.apply_operation(uuid,jsonb) from public,anon;
grant execute on function public.apply_operation(uuid,jsonb) to authenticated;
