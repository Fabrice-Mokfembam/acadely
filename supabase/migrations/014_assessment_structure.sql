alter table public.schools add column assessment_structure text not null default 'standard' check(assessment_structure in ('standard','pre_evaluation'));
create table public.assessment_years(school_id uuid references public.schools on delete cascade,academic_year text not null,structure text not null check(structure in ('standard','pre_evaluation')),primary key(school_id,academic_year));
alter table public.assessment_years enable row level security;
revoke all on public.assessment_years from public,anon,authenticated;
alter table public.marks drop constraint marks_sequence_check, add constraint marks_sequence_check check(sequence between 1 and 12);
alter table public.submissions drop constraint submissions_sequence_check, add constraint submissions_sequence_check check(sequence between 1 and 12);
alter table public.sequence_deadlines drop constraint sequence_deadlines_sequence_check, add constraint sequence_deadlines_sequence_check check(sequence between 1 and 12);

create function private.assessment_term(seq int) returns int language sql immutable set search_path='' as $$select ((case when seq>6 then seq-6 else seq end)+1)/2$$;
create function private.assessment_structure(sid uuid,yr text) returns text language sql stable set search_path='' as $$
 select coalesce((select structure from public.assessment_years where school_id=sid and academic_year=yr),'standard');
$$;
create function public.set_assessment_structure(p_school uuid,p_structure text) returns void language plpgsql security definer set search_path='' as $$
declare yr text;
begin
 if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
 if p_structure is null or p_structure not in ('standard','pre_evaluation') then raise exception 'Invalid assessment structure'; end if;
 select year into yr from public.schools where id=p_school for update;
 if private.assessment_structure(p_school,yr)=p_structure then return; end if;
 if exists(select 1 from public.approvals a join public.classes c on c.school_id=a.school_id and c.id=a.class_id where a.school_id=p_school and c.academic_year=yr) then
  raise exception 'Assessment structure cannot change after results have been approved for this academic year';
 end if;
 if p_structure='standard' and exists(select 1 from public.marks m join public.subjects s on s.school_id=m.school_id and s.id=m.subject_id join public.classes c on c.school_id=s.school_id and c.id=s.class_id where m.school_id=p_school and c.academic_year=yr and m.sequence>6) then raise exception 'Pre-evaluation marks already exist for this year'; end if;
 insert into public.assessment_years values(p_school,yr,p_structure) on conflict(school_id,academic_year) do update set structure=excluded.structure;
 update public.schools set assessment_structure=p_structure where id=p_school;
end; $$;
revoke all on function public.set_assessment_structure(uuid,text) from public,anon;
grant execute on function public.set_assessment_structure(uuid,text) to authenticated;

create function private.reset_assessment_year() returns trigger language plpgsql set search_path='' as $$
begin
 new.assessment_structure:=private.assessment_structure(new.id,new.year);
 return new;
end; $$;
create trigger reset_assessment_year before update of year on public.schools for each row when (old.year is distinct from new.year) execute function private.reset_assessment_year();

-- Sequences 1–6 keep their existing identifiers; 7–12 represent their corresponding pre-evaluations.
-- Effective marks expose the paired average to existing result/statistics algorithms.
create view private.assessment_marks as
 select m.school_id,m.student_id,m.subject_id,m.sequence,
 case when p.sequence is not null then case when m.status='exempt' and p.status='exempt' then null when m.status='exempt' or p.status='exempt' then null else (coalesce(m.value,0)+coalesce(p.value,0))/2 end else m.value end value,
 case when p.sequence is not null then case when m.status='exempt' and p.status='exempt' then 'exempt' when m.status='exempt' or p.status='exempt' then 'invalid' else 'mark' end else m.status end status
 from public.marks m join public.subjects s on s.school_id=m.school_id and s.id=m.subject_id join public.classes c on c.school_id=s.school_id and c.id=s.class_id
 left join public.marks p on p.school_id=m.school_id and p.student_id=m.student_id and p.subject_id=m.subject_id and p.sequence=m.sequence+6 and private.assessment_structure(m.school_id,c.academic_year)='pre_evaluation'
 where m.sequence<=6 and (private.assessment_structure(m.school_id,c.academic_year)='standard' or p.sequence is not null);
create view private.assessment_submissions as
 select su.* from public.submissions su join public.subjects s on s.school_id=su.school_id and s.id=su.subject_id join public.classes c on c.school_id=s.school_id and c.id=s.class_id
 where su.sequence<=6 and (private.assessment_structure(su.school_id,c.academic_year)='standard' or exists(select 1 from public.submissions pre where pre.school_id=su.school_id and pre.subject_id=su.subject_id and pre.sequence=su.sequence+6 and pre.status='submitted'));

-- Update the existing transaction functions while preserving their authorization, revision checks and audit trail.
do $$
declare definition text;
begin
 definition:=pg_get_functiondef('private.apply_school_operation(uuid,jsonb)'::regprocedure);
 definition:=replace(definition,'trm:=(seq+1)/2','trm:=private.assessment_term(seq)');
 definition:=replace(definition,'if seq not between 1 and 6','if seq not between 1 and 12 or (seq>6 and private.assessment_structure(p_school,yr)<>''pre_evaluation'')');
 execute definition;
 definition:=pg_get_functiondef('private.apply_academic_operation(uuid,jsonb)'::regprocedure);
 definition:=replace(definition,'seq not between 1 and 6','seq not between 1 and 12 or (seq>6 and private.assessment_structure(p_school,yr)<>''pre_evaluation'')');
 execute definition;
 definition:=pg_get_functiondef('private.compute_results(uuid,uuid,int)'::regprocedure);
 definition:=replace(definition,'public.marks','private.assessment_marks');
 definition:=replace(definition,'(a.status=''exempt'')<>(b.status=''exempt'')','(a.status=''exempt'')<>(b.status=''exempt'') or a.status=''invalid'' or b.status=''invalid''');
 execute definition;
 definition:=pg_get_functiondef('public.school_statistics(uuid,integer)'::regprocedure);
 definition:=replace(replace(definition,'public.marks','private.assessment_marks'),'public.submissions','private.assessment_submissions');
 execute definition;
 definition:=pg_get_functiondef('public.academic_intelligence(uuid,text)'::regprocedure);
 definition:=replace(replace(definition,'public.marks','private.assessment_marks'),'public.submissions','private.assessment_submissions');
 execute definition;
 definition:=pg_get_functiondef('private.submission_notification()'::regprocedure);
 definition:=replace(definition,'(new.sequence+1)/2','private.assessment_term(new.sequence)');
 definition:=replace(definition,'generate_series(term*2-1,term*2) q(seq)','unnest(case when private.assessment_structure(new.school_id,room.academic_year)=''pre_evaluation'' then array[term*2-1,term*2,term*2+5,term*2+6] else array[term*2-1,term*2] end) q(seq)');
 definition:=replace(definition,''' · Sequence ''||new.sequence',''' · ''||case when new.sequence>6 then ''Pre-evaluation ''||(new.sequence-6) else ''Sequence ''||new.sequence end');
 execute definition;
 definition:=pg_get_functiondef('private.deadline_notification()'::regprocedure);
 definition:=replace(definition,'((seq+1)/2)','private.assessment_term(seq)');
 definition:=replace(definition,'''Sequence ''||seq','(case when seq>6 then ''Pre-evaluation ''||(seq-6) else ''Sequence ''||seq end)');
 execute definition;
 definition:=pg_get_functiondef('public.queue_deadline_reminders()'::regprocedure);
 definition:=replace(definition,'((row_data.sequence+1)/2)','private.assessment_term(row_data.sequence)');
 definition:=replace(definition,'''Sequence ''||row_data.sequence','(case when row_data.sequence>6 then ''Pre-evaluation ''||(row_data.sequence-6) else ''Sequence ''||row_data.sequence end)');
 execute definition;
end $$;

alter function private.compute_results(uuid,uuid,int) rename to compute_paired_results;
create function private.compute_results(sid uuid,cid uuid,trm int) returns jsonb language plpgsql security definer set search_path='' as $$
declare results jsonb; yr text;
begin
 select academic_year into yr from public.classes where school_id=sid and id=cid;
 if private.assessment_structure(sid,yr)='pre_evaluation' and exists(
 select 1 from public.subjects s cross join generate_series(trm*2+5,trm*2+6) q where s.school_id=sid and s.class_id=cid and not exists(select 1 from public.submissions su where su.school_id=sid and su.subject_id=s.id and su.sequence=q and su.status='submitted')) then raise exception 'Both pre-evaluations must be submitted for every subject'; end if;
 results:=private.compute_paired_results(sid,cid,trm);
 if private.assessment_structure(sid,yr)='pre_evaluation' then
  select jsonb_agg(r.value||jsonb_build_object('rows',(select jsonb_agg(row.value||jsonb_build_object(
   'pre1',(select case when m.status='absent' then 0 else m.value end from public.marks m where m.school_id=sid and m.student_id=(r.value->'student'->>'id')::uuid and m.subject_id=(row.value->>'subject_id')::uuid and m.sequence=trm*2+5),
   'pre2',(select case when m.status='absent' then 0 else m.value end from public.marks m where m.school_id=sid and m.student_id=(r.value->'student'->>'id')::uuid and m.subject_id=(row.value->>'subject_id')::uuid and m.sequence=trm*2+6),
   'rawSeq1',(select case when m.status='absent' then 0 else m.value end from public.marks m where m.school_id=sid and m.student_id=(r.value->'student'->>'id')::uuid and m.subject_id=(row.value->>'subject_id')::uuid and m.sequence=trm*2-1),
   'rawSeq2',(select case when m.status='absent' then 0 else m.value end from public.marks m where m.school_id=sid and m.student_id=(r.value->'student'->>'id')::uuid and m.subject_id=(row.value->>'subject_id')::uuid and m.sequence=trm*2)
  ) order by row.ordinality) from jsonb_array_elements(r.value->'rows') with ordinality row(value,ordinality))) order by r.ordinality) into results from jsonb_array_elements(results) with ordinality r(value,ordinality);
 end if;
 return results;
end $$;
revoke all on function private.compute_results(uuid,uuid,int) from public,anon,authenticated;

-- Historical snapshots retain the structure of their academic year.
alter function public.school_snapshot(uuid,text) set schema private;
alter function private.school_snapshot(uuid,text) rename to assessment_base_snapshot;
revoke all on function private.assessment_base_snapshot(uuid,text) from public,anon,authenticated;
create function public.school_snapshot(p_school uuid,p_year text default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 result:=private.assessment_base_snapshot(p_school,p_year);
 return jsonb_set(result,'{school,assessment_structure}',to_jsonb(private.assessment_structure(p_school,result->'school'->>'year')));
end $$;
revoke all on function public.school_snapshot(uuid,text) from public,anon;
grant execute on function public.school_snapshot(uuid,text) to authenticated;
