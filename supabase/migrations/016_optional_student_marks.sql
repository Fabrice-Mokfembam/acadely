-- A blank mark is an unassessed student/subject, not a score of zero.
do $$
declare definition text;
begin
 definition:=pg_get_functiondef('private.apply_school_operation(uuid,jsonb)'::regprocedure);
 definition:=replace(definition,'if exists(select 1 from public.students st where school_id=p_school and class_id=cid and not exists(select 1 from public.marks where school_id=p_school and student_id=st.id and subject_id=sub.id and sequence=seq)) or not exists(select 1 from public.students where class_id=cid) then raise exception ''Complete missing marks first''; end if;','if not exists(select 1 from public.students where school_id=p_school and class_id=cid) then raise exception ''This class needs students''; end if;');
 execute definition;
end $$;

create or replace view private.assessment_marks as
 select m.school_id,m.student_id,m.subject_id,
 case when m.sequence>6 then m.sequence-6 else m.sequence end sequence,
 avg(case when m.status='absent' then 0 when m.status='mark' then m.value end) value,
 case when bool_and(m.status='exempt') then 'exempt' when count(*) filter(where m.status='mark')=0 and bool_or(m.status='absent') then 'absent' else 'mark' end status
 from public.marks m join public.subjects s on s.school_id=m.school_id and s.id=m.subject_id
 join public.classes c on c.school_id=m.school_id and c.id=s.class_id
 where m.sequence<=6 or private.assessment_structure(m.school_id,c.academic_year)='pre_evaluation'
 group by m.school_id,m.student_id,m.subject_id,case when m.sequence>6 then m.sequence-6 else m.sequence end;

create or replace function private.compute_paired_results(sid uuid,cid uuid,trm int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare out_results jsonb;
begin
 if not exists(select 1 from public.students where school_id=sid and class_id=cid) or not exists(select 1 from public.subjects where school_id=sid and class_id=cid) then raise exception 'Class needs students and subjects'; end if;
 with base as (
  select st.id student_id,sub.id subject_id,sub.name,mb.name teacher,sub.coefficient,
   a.value seq1,b.value seq2,
   (a.status is not null or b.status is not null) and coalesce(a.status='exempt',true) and coalesce(b.status='exempt',true) exempt
  from public.students st join public.subjects sub on sub.class_id=st.class_id and sub.school_id=st.school_id
  join public.memberships mb on mb.school_id=sid and mb.user_id=sub.teacher_id
  left join private.assessment_marks a on a.school_id=sid and a.student_id=st.id and a.subject_id=sub.id and a.sequence=trm*2-1
  left join private.assessment_marks b on b.school_id=sid and b.student_id=st.id and b.subject_id=sub.id and b.sequence=trm*2
  where st.school_id=sid and st.class_id=cid
 ), averaged as (
  select *,coalesce((seq1+seq2)/2,seq1,seq2) average from base
 ), positioned as (
  select *,coalesce(average*coefficient,0) points,case when average is not null then rank() over(partition by subject_id order by average desc nulls last) end position from averaged
 ), totals as (
  select student_id,jsonb_agg(jsonb_build_object('subject_id',subject_id,'name',name,'teacher',teacher,'coefficient',coefficient,'seq1',seq1,'seq2',seq2,'average',average,'points',points,'exempt',exempt,'position',position) order by name) rows,
   sum(points) total_points,coalesce(sum(coefficient) filter(where average is not null),0) total_coef,
   sum(seq1*coefficient)/nullif(sum(coefficient) filter(where seq1 is not null),0) seq1,
   sum(seq2*coefficient)/nullif(sum(coefficient) filter(where seq2 is not null),0) seq2
  from positioned group by student_id
 ), ranked as (
  select *,total_points/nullif(total_coef,0) average,case when total_coef>0 then rank() over(order by total_points/nullif(total_coef,0) desc nulls last) else 0 end position,count(*) over() size from totals
 )
 select jsonb_agg(jsonb_build_object('student',to_jsonb(st),'rows',r.rows,'average',r.average,'seq1',r.seq1,'seq2',r.seq2,'totalPoints',r.total_points,'totalCoef',r.total_coef,'position',r.position,'size',r.size,'remark',coalesce(to_jsonb(rm),jsonb_build_object('student_id',st.id,'term',trm,'teacher','','principal','','absences',0,'lateness',0,'conduct','','promotion',''))) order by st.name)
 into out_results from ranked r join public.students st on st.id=r.student_id left join public.remarks rm on rm.school_id=sid and rm.student_id=st.id and rm.term=trm;
 if trm=3 then
  if not exists(select 1 from public.approvals where school_id=sid and class_id=cid and term=1) or not exists(select 1 from public.approvals where school_id=sid and class_id=cid and term=2) then raise exception 'Approve terms 1 and 2 first'; end if;
  with annual as (
   select r.value r,a.value a,b.value b,(select avg(score) from unnest(array[(r.value->>'average')::numeric,(a.value->>'average')::numeric,(b.value->>'average')::numeric]) score) av
   from jsonb_array_elements(out_results) r
   left join public.approvals p1 on p1.school_id=sid and p1.class_id=cid and p1.term=1
   left join lateral (select value from jsonb_array_elements(p1.results) where value->'student'->>'id'=r.value->'student'->>'id') a on true
   left join public.approvals p2 on p2.school_id=sid and p2.class_id=cid and p2.term=2
   left join lateral (select value from jsonb_array_elements(p2.results) where value->'student'->>'id'=r.value->'student'->>'id') b on true
  ), numbered as(select *,case when av is not null then rank() over(order by av desc nulls last) end pos from annual)
  select jsonb_agg(r||jsonb_build_object('termAverages',jsonb_build_array((a->>'average')::numeric,(b->>'average')::numeric,(r->>'average')::numeric),'annualAverage',av,'annualPosition',pos)) into out_results from numbered;
 end if;
 return out_results;
end $$;

-- Subject statistics use the same available-score denominator as reports.
do $$
declare definition text;
begin
 definition:=pg_get_functiondef('public.school_statistics(uuid,integer)'::regprocedure);
 definition:=replace(definition,'and m1.status <> ''exempt'' and m2.status <> ''exempt''','and (m1.value is not null or m2.value is not null)');
 definition:=replace(definition,'(coalesce(m1.value, 0) + coalesce(m2.value, 0)) / 2','coalesce((m1.value+m2.value)/2,m1.value,m2.value)');
 execute definition;
 definition:=pg_get_functiondef('public.academic_intelligence(uuid,text)'::regprocedure);
 definition:=replace(definition,'from subject_sequences group by','from subject_sequences where exists(select 1 from private.assessment_submissions su where su.school_id=p_school and su.subject_id=subject_sequences.subject_id and su.sequence=((subject_sequences.sequence+1)/2)*2-1 and su.status=''submitted'') and exists(select 1 from private.assessment_submissions su where su.school_id=p_school and su.subject_id=subject_sequences.subject_id and su.sequence=((subject_sequences.sequence+1)/2)*2 and su.status=''submitted'') group by');
 definition:=replace(definition,'having count(value)=2','having count(value)>0');
 execute definition;
end $$;
