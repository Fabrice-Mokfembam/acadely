-- Approve a class using saved marks, without requiring individual submissions.
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('private.apply_school_operation(uuid,jsonb)'::regprocedure);
 updated:=regexp_replace(definition,'if exists\(select 1 from public.subjects sb cross join generate_series\(trm\*2-1,trm\*2\) q.*?raise exception ''Both sequences must be submitted for every subject'';end if;','if not exists(select 1 from public.students st join public.marks m on m.school_id=st.school_id and m.student_id=st.id join public.subjects s on s.school_id=st.school_id and s.id=m.subject_id and s.class_id=st.class_id where st.school_id=p_school and st.class_id=cid and private.assessment_term(m.sequence)=trm and m.status in (''mark'',''absent'')) then raise exception ''Save at least one mark before approving results'';end if;');
 if updated=definition then raise exception 'Approval submission check not found'; end if;
 execute updated;
 definition:=pg_get_functiondef('private.compute_results(uuid,uuid,int)'::regprocedure);
 updated:=regexp_replace(definition,'if private.assessment_structure\(sid,yr\)=''pre_evaluation'' and exists\(.*?raise exception ''Both pre-evaluations must be submitted for every subject''; end if;','','s');
 if updated=definition then raise exception 'Pre-evaluation submission check not found'; end if;
 execute updated;
end $$;

-- One shared, available-mark calculation for class statistics and academic intelligence.
create view private.live_class_scores as
 with subject_scores as (
  select st.school_id,st.class_id,st.id student_id,st.name student_name,s.id subject_id,s.coefficient,(m.sequence+1)/2 term,
   avg(case when m.status='absent' then 0 when m.status='mark' then m.value end) term_score,
   max(case when m.sequence%2=1 then m.value end) first_score,
   max(case when m.sequence%2=0 then m.value end) second_score
  from private.assessment_marks m
  join public.students st on st.school_id=m.school_id and st.id=m.student_id
  join public.subjects s on s.school_id=m.school_id and s.id=m.subject_id and s.class_id=st.class_id
  group by st.school_id,st.class_id,st.id,st.name,s.id,s.coefficient,(m.sequence+1)/2
 )
 select school_id,class_id,student_id,student_name,term,
  sum(term_score*coefficient)/nullif(sum(coefficient) filter(where term_score is not null),0) term_score,
  sum(first_score*coefficient)/nullif(sum(coefficient) filter(where first_score is not null),0) first_score,
  sum(second_score*coefficient)/nullif(sum(coefficient) filter(where second_score is not null),0) second_score
 from subject_scores group by school_id,class_id,student_id,student_name,term;
revoke all on private.live_class_scores from public,anon,authenticated;

create or replace function public.school_statistics(p_school uuid, p_term integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  school_admin boolean := private.is_admin(p_school);
begin
  if viewer is null or not private.is_member(p_school) then
    raise exception 'School access denied' using errcode = '42501';
  end if;
  if p_term is null or p_term not between 1 and 3 then raise exception 'Choose a valid term'; end if;

  return (
    with rooms as materialized (
      select c.id, c.name, c.section,
        (school_admin or (c.class_master_id is not distinct from viewer and private.teaches_class(p_school, c.id, viewer))) as can_view_class
      from public.classes c join public.schools s on s.id = c.school_id and s.year = c.academic_year
      where c.school_id = p_school
    ),
    enrolled as materialized (
      select st.class_id, count(*) as total
      from public.students st
      where st.school_id = p_school
      group by st.class_id
    ),
    class_scores as (
      select r.id, r.name, r.section, coalesce(e.total, 0) as enrolled,
        count(score.value) as assessed, count(*) filter (where score.value >= 10) as passed,
        coalesce(sum(score.value), 0) as score_sum, min(score.value) as lowest, max(score.value) as highest
      from rooms r
      left join enrolled e on e.class_id = r.id
      left join lateral (select term_score as value from private.live_class_scores where school_id=p_school and class_id=r.id and term=p_term) score on true
      where r.can_view_class
      group by r.id, r.name, r.section, e.total
    ),
    subjects as materialized (
      select s.id, s.name, r.id as class_id, r.name as class_name, r.section,
        coalesce(e.total, 0) as enrolled,
        coalesce(first.status = 'submitted', false) as first_submitted,
        coalesce(second.status = 'submitted', false) as second_submitted
      from public.subjects s join rooms r on r.id = s.class_id
      left join enrolled e on e.class_id = s.class_id
      left join private.assessment_submissions first on first.school_id = p_school and first.subject_id = s.id and first.sequence = p_term * 2 - 1
      left join private.assessment_submissions second on second.school_id = p_school and second.subject_id = s.id and second.sequence = p_term * 2
      where s.school_id = p_school and (r.can_view_class or private.can_subject(p_school, s.id))
    ),
    subject_scores as (
      select s.id, period.name as period, count(score.value) as assessed,
        count(*) filter (where score.value >= 10) as passed,
        count(*) filter (where score.exempt) as exempt,
        coalesce(sum(score.value), 0) as score_sum, min(score.value) as lowest, max(score.value) as highest
      from subjects s
      cross join (values ('first'), ('second'), ('term')) as period(name)
      left join lateral (
        select
          case
            when period.name = 'first' and m1.status <> 'exempt' then coalesce(m1.value, 0)
            when period.name = 'second' and m2.status <> 'exempt' then coalesce(m2.value, 0)
            when period.name = 'term'
              and (m1.value is not null or m2.value is not null)
              then coalesce((m1.value+m2.value)/2,m1.value,m2.value)
          end as value,
          case period.name
            when 'first' then m1.status = 'exempt'
            when 'second' then m2.status = 'exempt'
            else true and (m1.status is not null or m2.status is not null) and coalesce(m1.status = 'exempt',true) and coalesce(m2.status = 'exempt',true)
          end as exempt
        from public.students st
        left join private.assessment_marks m1 on m1.school_id = p_school and m1.student_id = st.id and m1.subject_id = s.id and m1.sequence = p_term * 2 - 1
        left join private.assessment_marks m2 on m2.school_id = p_school and m2.student_id = st.id and m2.subject_id = s.id and m2.sequence = p_term * 2
        where st.school_id = p_school and st.class_id = s.class_id
      ) score on true
      group by s.id, period.name
    ),
    subject_periods as (
      select id, jsonb_object_agg(period, to_jsonb(subject_scores) - 'id' - 'period') as periods
      from subject_scores group by id
    )
    select jsonb_build_object(
      'classes', coalesce((select jsonb_agg(to_jsonb(c) order by c.section, c.name) from class_scores c), '[]'::jsonb),
      'subjects', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object('periods', p.periods)
        order by s.name, s.class_name) from subjects s join subject_periods p on p.id = s.id), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.school_statistics(uuid, integer) from public, anon;
grant execute on function public.school_statistics(uuid, integer) to authenticated;

create or replace function public.academic_intelligence(p_school uuid,p_year text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare viewer uuid:=auth.uid(); admin boolean:=private.is_admin(p_school); active_year text; selected_year text;
begin
 if viewer is null or not private.is_member(p_school) then raise exception 'School access denied' using errcode='42501'; end if;
 select year into active_year from public.schools where id=p_school;
 selected_year:=coalesce(p_year,active_year);
 return (
 with rooms as materialized (
  select c.id,c.name,c.section,c.academic_year,
   (admin or (c.class_master_id=viewer and private.teaches_class(p_school,c.id,viewer))) as class_access
  from public.classes c where c.school_id=p_school
 ), subjects as materialized (
  select s.id,s.name,r.id class_id,r.name class_name,r.section,r.academic_year
  from public.subjects s join rooms r on r.id=s.class_id
  where s.school_id=p_school and (r.class_access or private.can_subject(p_school,s.id))
 ), class_results as materialized (
  select r.id class_id,r.name class_name,r.section,r.academic_year,a.term,
   a.student_id,a.student_name,
   a.term_score,a.first_score,a.second_score,
   case when a.term=3 and count(a.term_score) over(partition by r.id,a.student_id)=3 then avg(a.term_score) over(partition by r.id,a.student_id) end annual_score
  from rooms r join private.live_class_scores a on a.school_id=p_school and a.class_id=r.id where r.class_access
 ), class_values as (
  select c.class_id,c.class_name,c.section,c.academic_year,c.student_id,c.student_name,p.period,p.value
  from class_results c cross join lateral(values
   ('term:'||c.term,c.term_score),('sequence:'||(c.term*2-1),c.first_score),
   ('sequence:'||(c.term*2),c.second_score),('annual',c.annual_score)
  ) p(period,value) where p.value is not null
 ), subject_sequences as materialized (
  select s.id subject_id,s.name subject_name,s.class_id,s.class_name,s.section,s.academic_year,
   st.id student_id,st.name student_name,m.sequence,
   case when m.status='absent' then 0 when m.status='mark' then m.value end value
  from subjects s join private.assessment_marks m on m.school_id=p_school and m.subject_id=s.id
  join public.students st on st.school_id=p_school and st.id=m.student_id and st.class_id=s.class_id
 ), subject_terms as (
  select subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,(sequence+1)/2 term,avg(value) value
  from subject_sequences group by subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,(sequence+1)/2
  having count(value)>0
 ), subject_values as (
  select subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,'sequence:'||sequence period,value from subject_sequences where value is not null
  union all
  select subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,'term:'||term,value from subject_terms
  union all
  select subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,'annual',avg(value)
  from subject_terms group by subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name having count(*)=3
 ), all_values as (
  select 'class' kind,class_id id,class_name name,class_id,class_name,section,academic_year,student_id,student_name,period,value from class_values
  union all select 'subject',subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,period,value from subject_values
 ), aggregates as (
  select kind,id,name,class_id,class_name,section,academic_year as year,period,count(*) assessed,
   count(*) filter(where value>=10) passed,sum(value) score_sum,min(value) lowest,max(value) highest,
   count(*) filter(where value<10) below10,count(*) filter(where value>=10 and value<12) from10,
   count(*) filter(where value>=12 and value<14) from12,count(*) filter(where value>=14 and value<16) from14,
   count(*) filter(where value>=16) from16
  from all_values group by kind,id,name,class_id,class_name,section,academic_year,period
 ), declines as (
  select a.kind,a.id,a.name,a.class_id,a.class_name,a.section,a.student_name,a.period,
   b.value previous,a.value current
  from all_values a join all_values b on b.kind=a.kind and b.id=a.id and b.student_id=a.student_id and b.academic_year=a.academic_year
   and b.period=case when a.period like 'sequence:%' then 'sequence:'||(split_part(a.period,':',2)::int-1)
                  when a.period like 'term:%' then 'term:'||(split_part(a.period,':',2)::int-1) end
  where a.academic_year=selected_year and b.value-a.value>=2
 )
 select jsonb_build_object('active_year',active_year,'year',selected_year,
  'years',coalesce((select jsonb_agg(y order by y desc) from (select distinct academic_year y from rooms where class_access or exists(select 1 from subjects s where s.class_id=rooms.id) union select active_year) ys),'[]'::jsonb),
  'rows',coalesce((select jsonb_agg(to_jsonb(a) order by year,kind,name,class_name,period) from aggregates a),'[]'::jsonb),
  'declines',coalesce((select jsonb_agg(to_jsonb(d) order by previous-current desc,student_name) from declines d),'[]'::jsonb))
 );
end; $$;
revoke all on function public.academic_intelligence(uuid,text) from public,anon;
grant execute on function public.academic_intelligence(uuid,text) to authenticated;

-- Keep previously approved assessments locked if a class must be reopened.
create table public.approval_assessment_locks (
 school_id uuid not null,
 subject_id uuid not null,
 sequence integer not null check(sequence between 1 and 12),
 primary key(school_id,subject_id,sequence),
 foreign key(school_id,subject_id) references public.subjects(school_id,id) on delete cascade
);
alter table public.approval_assessment_locks enable row level security;
revoke all on public.approval_assessment_locks from public,anon,authenticated;

do $$
declare definition text; updated text; locks text;
begin
 definition:=pg_get_functiondef('private.apply_school_operation(uuid,jsonb)'::regprocedure);
 locks:='insert into public.approval_assessment_locks(school_id,subject_id,sequence)
  select p_school,s.id,q.seq from public.subjects s
  cross join lateral unnest(case when private.assessment_structure(p_school,yr)=''pre_evaluation'' then array[trm*2-1,trm*2,trm*2+5,trm*2+6] else array[trm*2-1,trm*2] end) q(seq)
  where s.school_id=p_school and s.class_id=cid on conflict do nothing;';
 updated:=replace(definition,'if exists(select 1 from public.approvals where school_id=p_school and class_id=cid and term=trm) then raise exception ''Results approved. Reopen class first''; end if;',
 'if exists(select 1 from public.approvals where school_id=p_school and class_id=cid and term=trm) then
  if k<>''reopen_subject'' or not private.is_admin(p_school) then raise exception ''Results approved. Reopen class first''; end if;
  '||locks||' delete from public.approvals where school_id=p_school and class_id=cid and (term=trm or term=3);
 end if;
 if k<>''reopen_subject'' and exists(select 1 from public.approval_assessment_locks where school_id=p_school and subject_id=sub.id and sequence=seq) then raise exception ''Assessment locked. Ask administrator to reopen''; end if;');
 if updated=definition then raise exception 'Approval lock check not found'; end if;
 updated:=replace(updated,'if k=''reopen_subject'' then','if k=''reopen_subject'' then
 if private.is_admin(p_school) then delete from public.approval_assessment_locks where school_id=p_school and subject_id=sub.id and sequence=seq; end if;');
 updated:=replace(updated,'if k=''reopen_class'' then','if k=''reopen_class'' then
  if exists(select 1 from public.approvals where school_id=p_school and class_id=cid and term=trm) then '||locks||' end if;');
 execute updated;
end $$;

-- All assigned teachers need the approval lock, including teachers who are not class masters.
alter function public.school_snapshot(uuid,text) set schema private;
alter function private.school_snapshot(uuid,text) rename to available_results_snapshot;
revoke all on function private.available_results_snapshot(uuid,text) from public,anon,authenticated;
create function public.school_snapshot(p_school uuid,p_year text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 result:=private.available_results_snapshot(p_school,p_year);
 return result||jsonb_build_object('approved_classes',coalesce((
  select jsonb_agg(jsonb_build_object('class_id',a.class_id,'term',a.term))
  from public.approvals a join public.classes c on c.id=a.class_id and c.school_id=a.school_id
  where a.school_id=p_school and c.academic_year=result->'school'->>'year' and private.can_class(p_school,c.id)
 ),'[]'::jsonb),'approval_locks',coalesce((
  select jsonb_agg(jsonb_build_object('subject_id',l.subject_id,'sequence',l.sequence))
  from public.approval_assessment_locks l join public.subjects s on s.id=l.subject_id and s.school_id=l.school_id
  join public.classes c on c.id=s.class_id and c.school_id=s.school_id
  where l.school_id=p_school and c.academic_year=result->'school'->>'year' and private.can_subject(p_school,s.id)
 ),'[]'::jsonb));
end $$;
revoke all on function public.school_snapshot(uuid,text) from public,anon;
grant execute on function public.school_snapshot(uuid,text) to authenticated;
