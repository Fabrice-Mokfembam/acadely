alter table public.schools
 add column report_template text not null default 'classic' check(report_template in ('classic','photo','compact')),
 add column report_email text not null default '' check(length(report_email)<=200),
 add column report_phone text not null default '' check(length(report_phone)<=60),
 add column report_principal text not null default '' check(length(report_principal)<=150);

create table public.student_report_photos (
 school_id uuid not null references public.schools on delete cascade,
 learner_id uuid not null,
 photo_data text not null check(length(photo_data)<=180000 and photo_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
 primary key(school_id,learner_id)
);
alter table public.student_report_photos enable row level security;
revoke all on public.student_report_photos from public,anon,authenticated;

create function public.save_report_settings(p_school uuid,p_template text,p_email text,p_phone text,p_principal text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_admin(p_school) then raise exception 'Administrator only' using errcode='42501'; end if;
 update public.schools set report_template=p_template,report_email=trim(p_email),report_phone=trim(p_phone),report_principal=trim(p_principal) where id=p_school;
end; $$;

create function public.save_student_report_photo(p_school uuid,p_student uuid,p_photo text) returns void
language plpgsql security definer set search_path='' as $$
declare learner uuid;
begin
 if not private.is_admin(p_school) then raise exception 'Administrator only' using errcode='42501'; end if;
 select learner_id into learner from public.students where school_id=p_school and id=p_student;
 if learner is null then raise exception 'Student not found'; end if;
 if p_photo is null then
  delete from public.student_report_photos where school_id=p_school and learner_id=learner;
 else
  insert into public.student_report_photos(school_id,learner_id,photo_data) values(p_school,learner,p_photo)
  on conflict(school_id,learner_id) do update set photo_data=excluded.photo_data;
 end if;
end; $$;

create function public.report_photos(p_school uuid,p_students uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_admin(p_school) then raise exception 'Administrator only' using errcode='42501'; end if;
 return coalesce((select jsonb_object_agg(s.id,p.photo_data)
 from public.students s join public.student_report_photos p on p.school_id=s.school_id and p.learner_id=s.learner_id
 where s.school_id=p_school and s.id=any(p_students)), '{}'::jsonb);
end; $$;
revoke all on function public.save_report_settings(uuid,text,text,text,text),public.save_student_report_photo(uuid,uuid,text),public.report_photos(uuid,uuid[]) from public,anon;
grant execute on function public.save_report_settings(uuid,text,text,text,text),public.save_student_report_photo(uuid,uuid,text),public.report_photos(uuid,uuid[]) to authenticated;
