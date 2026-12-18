create table public.sequence_deadlines (
 school_id uuid references public.schools on delete cascade,
 academic_year text not null,
 sequence integer not null check(sequence between 1 and 6),
 closes_at timestamptz not null,
 primary key(school_id, academic_year, sequence)
);
alter table public.sequence_deadlines enable row level security;
revoke all on public.sequence_deadlines from public, anon, authenticated;

alter table public.students add column learner_id uuid not null default gen_random_uuid();
create index students_learner_history on public.students(school_id,learner_id);
create table public.withdrawn_enrollments (
 school_id uuid not null references public.schools on delete cascade,
 id uuid not null,
 learner_id uuid not null,
 name text not null,
 code text not null,
 year text not null,
 class_name text not null,
 level text not null,
 section text not null,
 primary key(school_id,id)
);
alter table public.withdrawn_enrollments enable row level security;
revoke all on public.withdrawn_enrollments from public,anon,authenticated;
create table public.curriculum_templates (
 school_id uuid references public.schools on delete cascade,
 id uuid not null default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 150),
 subjects jsonb not null,
 primary key(school_id,id),
 unique(school_id,name)
);
alter table public.curriculum_templates enable row level security;
revoke all on public.curriculum_templates from public, anon, authenticated;

-- Existing enrollment records and approved report snapshots are retained.
alter function public.apply_operation(uuid,jsonb) set schema private;
alter function private.apply_operation(uuid,jsonb) rename to apply_teaching_operation;
revoke all on function private.apply_teaching_operation(uuid,jsonb) from public,anon,authenticated;

create function public.apply_operation(p_school uuid,p_operation jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 k text:=p_operation->>'kind'; actor_id uuid:=auth.uid(); yr text; seq int;
 item jsonb:=p_operation->'item'; row_data jsonb; student public.students; target public.classes; source public.classes;
 target_id uuid; subject_id uuid; teacher_id uuid; closing timestamptz; template jsonb;
begin
 if not private.is_member(p_school) then raise exception 'School access denied'; end if;
 select year into yr from public.schools where id=p_school for update;
 if exists(select 1 from public.audit_log a where a.school_id=p_school and a.actor=actor_id and a.operation_id=(p_operation->>'operation_id')::uuid) then return; end if;
 if k in ('save_marks','submit','bulk_submit') then
  seq:=(p_operation->>'sequence')::int;
  if seq is null or seq not between 1 and 6 then raise exception 'Invalid sequence'; end if;
  if not private.is_admin(p_school) and exists(select 1 from public.sequence_deadlines d where d.school_id=p_school and d.academic_year=yr and d.sequence=seq and d.closes_at <= now()) then
   raise exception 'The submission deadline has passed. Contact your administrator.';
  end if;
 end if;
 if k='bulk_submit' then
  if jsonb_typeof(p_operation->'subject_ids') is distinct from 'array' or jsonb_array_length(p_operation->'subject_ids') not between 1 and 200 then raise exception 'Select 1–200 assignments'; end if;
  for subject_id in select distinct value::uuid from jsonb_array_elements_text(p_operation->'subject_ids') loop
   perform private.apply_teaching_operation(p_school,jsonb_build_object('kind','submit','subject_id',subject_id,'sequence',seq));
  end loop;
 elsif k in ('set_deadline','move_student','withdraw_student','promote_students','save_curriculum','apply_curriculum','import_academic') then
  if not private.is_admin(p_school) then raise exception 'Administrator only'; end if;
  if k='set_deadline' then
   seq:=(item->>'sequence')::int;
   if seq is null or seq not between 1 and 6 then raise exception 'Invalid sequence'; end if;
   closing:=nullif(item->>'closes_at','')::timestamptz;
   if closing is null then delete from public.sequence_deadlines where school_id=p_school and academic_year=yr and sequence=seq;
   else insert into public.sequence_deadlines values(p_school,yr,seq,closing) on conflict(school_id,academic_year,sequence) do update set closes_at=excluded.closes_at; end if;
  elsif k in ('move_student','withdraw_student') then
   select * into student from public.students where school_id=p_school and id=(item->>'student_id')::uuid;
   select * into source from public.classes where school_id=p_school and id=student.class_id;
   if student.id is null or source.academic_year<>yr then raise exception 'Choose an active student'; end if;
   -- Preserve historical marks by requiring a clean roster before changing an enrollment.
   if exists(select 1 from public.marks where school_id=p_school and student_id=student.id)
    or exists(select 1 from public.remarks where school_id=p_school and student_id=student.id)
    or exists(select 1 from public.approvals where school_id=p_school and class_id=source.id)
    or exists(select 1 from public.submissions su join public.subjects s on s.id=su.subject_id and s.school_id=su.school_id where s.school_id=p_school and s.class_id=source.id and su.status='submitted')
    then raise exception 'This enrollment has marks or submitted results. Preserve it and use next-year progression.'; end if;
   if k='withdraw_student' then
    insert into public.withdrawn_enrollments values(p_school,student.id,student.learner_id,student.name,student.code,source.academic_year,source.name,source.level,source.section);
    delete from public.students where school_id=p_school and id=student.id;
   else
    select * into target from public.classes where school_id=p_school and id=(item->>'class_id')::uuid and academic_year=yr;
    if target.id is null or target.id=source.id then raise exception 'Choose a different active class'; end if;
    if exists(select 1 from public.approvals where school_id=p_school and class_id=target.id) or exists(select 1 from public.submissions su join public.subjects s on s.id=su.subject_id and s.school_id=su.school_id where s.school_id=p_school and s.class_id=target.id and su.status='submitted') then raise exception 'Target class roster is locked'; end if;
    update public.students set class_id=target.id where school_id=p_school and id=student.id;
   end if;
  elsif k='promote_students' then
   if jsonb_typeof(p_operation->'items') is distinct from 'array' or jsonb_array_length(p_operation->'items') not between 1 and 1000 then raise exception 'Select 1–1000 students'; end if;
   for row_data in select value from jsonb_array_elements(p_operation->'items') loop
    select * into student from public.students where school_id=p_school and id=(row_data->>'student_id')::uuid;
    select * into source from public.classes where school_id=p_school and id=student.class_id;
    select * into target from public.classes where school_id=p_school and id=(row_data->>'class_id')::uuid and academic_year=yr;
    if student.id is null or target.id is null or source.section<>target.section or source.academic_year>=yr then raise exception 'Choose a historical student and an active target class in the same section'; end if;
    if not exists(select 1 from public.approvals where school_id=p_school and class_id=source.id and term=3) then raise exception 'Approve the annual results before progression'; end if;
    if exists(select 1 from public.students st join public.classes c on c.id=st.class_id and c.school_id=st.school_id where st.school_id=p_school and st.learner_id=student.learner_id and c.academic_year=yr) then raise exception 'Student already enrolled this academic year'; end if;
    if exists(select 1 from public.approvals where school_id=p_school and class_id=target.id) or exists(select 1 from public.submissions su join public.subjects s on s.id=su.subject_id and s.school_id=su.school_id where s.school_id=p_school and s.class_id=target.id and su.status='submitted') then raise exception 'Target class roster is locked'; end if;
   if exists(select 1 from public.students st join public.classes c on c.id=st.class_id and c.school_id=st.school_id where st.school_id=p_school and st.learner_id=student.learner_id and c.academic_year>source.academic_year and c.academic_year<yr) then raise exception 'Use the latest historical enrollment for progression'; end if;
    insert into public.students(school_id,class_id,code,name,dob,learner_id) values(p_school,target.id,student.code,student.name,student.dob,student.learner_id);
   end loop;
  elsif k='save_curriculum' then
   select jsonb_agg(jsonb_build_object('name',s.name,'coefficient',s.coefficient,'teacher_id',s.teacher_id) order by s.name) into template from public.subjects s where s.school_id=p_school and s.class_id=(item->>'class_id')::uuid;
   if template is null then raise exception 'Choose a class with subjects'; end if;
   insert into public.curriculum_templates(school_id,id,name,subjects) values(p_school,(item->>'id')::uuid,trim(item->>'name'),template);
  elsif k='apply_curriculum' then
   select subjects into template from public.curriculum_templates where school_id=p_school and id=(item->>'template_id')::uuid;
   if template is null then raise exception 'Unknown template'; end if;
   target_id:=(item->>'class_id')::uuid;
   for row_data in select value from jsonb_array_elements(template) loop
    perform private.apply_teaching_operation(p_school,jsonb_build_object('kind','subject','item',row_data||jsonb_build_object('id',gen_random_uuid(),'class_id',target_id)));
   end loop;
  else
   if jsonb_typeof(p_operation->'items') is distinct from 'array' or jsonb_array_length(p_operation->'items') not between 1 and 500 then raise exception 'Import 1–500 rows'; end if;
   for row_data in select value from jsonb_array_elements(p_operation->'items') loop
    if coalesce(row_data->>'kind','') not in ('class','subject','assign_subject_teachers') then raise exception 'Unsupported import action'; end if;
    perform private.apply_teaching_operation(p_school,row_data);
   end loop;
  end if;
 else
  perform private.apply_teaching_operation(p_school,p_operation);
  return;
 end if;
 insert into public.audit_log(school_id,actor,operation,operation_id,details) values(p_school,actor_id,k,(p_operation->>'operation_id')::uuid,p_operation);
end; $$;
revoke all on function public.apply_operation(uuid,jsonb) from public,anon;
grant execute on function public.apply_operation(uuid,jsonb) to authenticated;

-- A withdrawn enrollment has no marks and is excluded from active roster reads.
-- Existing SQL routines use the students relation, so expose withdrawn records via history only.
create function public.academic_management(p_school uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare yr text; admin boolean:=private.is_admin(p_school);
begin
 if auth.uid() is null or not private.is_member(p_school) then raise exception 'School access denied'; end if;
 select year into yr from public.schools where id=p_school;
 return jsonb_build_object(
 'deadlines',coalesce((select jsonb_agg(jsonb_build_object('sequence',sequence,'closes_at',closes_at)) from public.sequence_deadlines where school_id=p_school and academic_year=yr),'[]'::jsonb),
 'templates',case when admin then coalesce((select jsonb_agg(to_jsonb(t)) from public.curriculum_templates t where school_id=p_school),'[]'::jsonb) else '[]'::jsonb end,
 'history',case when admin then coalesce((select jsonb_agg(jsonb_build_object('id',st.id,'learner_id',st.learner_id,'name',st.name,'code',st.code,'year',c.academic_year,'class_name',c.name,'level',c.level,'section',c.section,'withdrawn',false,'annual_average',(select (r->>'annualAverage')::numeric from public.approvals a cross join lateral jsonb_array_elements(a.results) r where a.school_id=p_school and a.class_id=c.id and a.term=3 and r->'student'->>'id'=st.id::text))) from public.students st join public.classes c on c.school_id=st.school_id and c.id=st.class_id where st.school_id=p_school),'[]'::jsonb)
 || coalesce((select jsonb_agg(to_jsonb(w)-'school_id'||jsonb_build_object('withdrawn',true,'annual_average',null)) from public.withdrawn_enrollments w where w.school_id=p_school),'[]'::jsonb) else '[]'::jsonb end
 );
end; $$;
revoke all on function public.academic_management(uuid) from public,anon;
grant execute on function public.academic_management(uuid) to authenticated;
