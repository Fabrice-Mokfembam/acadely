-- Scope academic marks once and calculate period declines with a window function.
create index if not exists subjects_school_class_idx on public.subjects(school_id,class_id);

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
 ), school_marks as materialized (
  select m.student_id,m.subject_id,s.class_id,(case when m.sequence>6 then m.sequence-6 else m.sequence end) sequence,
    avg(case when m.status='absent' then 0 when m.status='mark' then m.value end) value
  from public.marks m
  join public.subjects s on s.school_id=m.school_id and s.id=m.subject_id
  join rooms r on r.id=s.class_id
  where m.school_id=p_school and (m.sequence<=6 or private.assessment_structure(p_school,r.academic_year)='pre_evaluation')
  group by m.student_id,m.subject_id,s.class_id,(case when m.sequence>6 then m.sequence-6 else m.sequence end)
 ), class_subject_scores as (
  select m.class_id,m.student_id,m.subject_id,(m.sequence+1)/2 term,s.coefficient,
   avg(m.value) term_score,max(m.value) filter(where m.sequence%2=1) first_score,max(m.value) filter(where m.sequence%2=0) second_score
  from school_marks m join public.subjects s on s.school_id=p_school and s.id=m.subject_id
  join rooms r on r.id=m.class_id and r.class_access
  join public.students st on st.school_id=p_school and st.id=m.student_id and st.class_id=m.class_id
  group by m.class_id,m.student_id,m.subject_id,(m.sequence+1)/2,s.coefficient
 ), class_scores as (
  select class_id,student_id,term,
   sum(term_score*coefficient)/nullif(sum(coefficient) filter(where term_score is not null),0) term_score,
   sum(first_score*coefficient)/nullif(sum(coefficient) filter(where first_score is not null),0) first_score,
   sum(second_score*coefficient)/nullif(sum(coefficient) filter(where second_score is not null),0) second_score
  from class_subject_scores group by class_id,student_id,term
 ), class_results as materialized (
  select r.id class_id,r.name class_name,r.section,r.academic_year,a.term,
   a.student_id,st.name student_name,
   a.term_score,a.first_score,a.second_score,
   case when a.term=3 and count(a.term_score) over(partition by r.id,a.student_id)=3 then avg(a.term_score) over(partition by r.id,a.student_id) end annual_score
  from rooms r join class_scores a on a.class_id=r.id join public.students st on st.school_id=p_school and st.id=a.student_id where r.class_access
 ), class_values as (
  select c.class_id,c.class_name,c.section,c.academic_year,c.student_id,c.student_name,p.period,p.value
  from class_results c cross join lateral(values
   ('term:'||c.term,c.term_score),('sequence:'||(c.term*2-1),c.first_score),
   ('sequence:'||(c.term*2),c.second_score),('annual',c.annual_score)
  ) p(period,value) where p.value is not null
 ), subject_sequences as materialized (
  select s.id subject_id,s.name subject_name,s.class_id,s.class_name,s.section,s.academic_year,
   st.id student_id,st.name student_name,m.sequence,
   m.value
  from subjects s join school_marks m on m.subject_id=s.id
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
 ), all_values as materialized (
  select 'class' kind,class_id id,class_name name,class_id,class_name,section,academic_year,student_id,student_name,period,value from class_values
  union all select 'subject',subject_id,subject_name,class_id,class_name,section,academic_year,student_id,student_name,period,value from subject_values
 ), aggregates as (
  select kind,id,name,class_id,class_name,section,academic_year as year,period,count(*) assessed,
   count(*) filter(where value>=10) passed,sum(value) score_sum,min(value) lowest,max(value) highest,
   count(*) filter(where value<10) below10,count(*) filter(where value>=10 and value<12) from10,
   count(*) filter(where value>=12 and value<14) from12,count(*) filter(where value>=14 and value<16) from14,
   count(*) filter(where value>=16) from16
  from all_values group by kind,id,name,class_id,class_name,section,academic_year,period
 ), ordered_periods as (
  select a.*,split_part(period,':',1) period_kind,split_part(period,':',2)::int period_number
  from all_values a where a.academic_year=selected_year and a.period<>'annual'
 ), comparisons as (
  select a.*,lag(value) over w previous,lag(period_number) over w previous_period
  from ordered_periods a
  window w as (partition by kind,id,student_id,academic_year,period_kind order by period_number)
 ), declines as (
  select kind,id,name,class_id,class_name,section,student_name,period,previous,value current
  from comparisons where previous_period=period_number-1 and previous-value>=2
 )
 select jsonb_build_object('active_year',active_year,'year',selected_year,
  'years',coalesce((select jsonb_agg(y order by y desc) from (select distinct academic_year y from rooms where class_access or exists(select 1 from subjects s where s.class_id=rooms.id) union select active_year) ys),'[]'::jsonb),
  'rows',coalesce((select jsonb_agg(to_jsonb(a) order by year,kind,name,class_name,period) from aggregates a),'[]'::jsonb),
  'declines',coalesce((select jsonb_agg(to_jsonb(d) order by previous-current desc,student_name) from declines d),'[]'::jsonb))
 );
end; $$;
revoke all on function public.academic_intelligence(uuid,text) from public,anon;
grant execute on function public.academic_intelligence(uuid,text) to authenticated;

