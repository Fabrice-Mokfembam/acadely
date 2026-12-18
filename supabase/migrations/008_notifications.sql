alter table public.memberships add column whatsapp_number text check(whatsapp_number is null or whatsapp_number ~ '^\+[1-9][0-9]{7,14}$');
alter table public.memberships add column whatsapp_opt_in boolean not null default false;
alter table public.memberships add column email_notifications boolean not null default true;

create table public.notifications (
 id uuid primary key default gen_random_uuid(), school_id uuid not null, user_id uuid not null,
 event_key text not null, title text not null, body text not null, href text not null,
 created_at timestamptz not null default now(), read_at timestamptz,
 unique(school_id,user_id,event_key),
 foreign key(school_id,user_id) references public.memberships(school_id,user_id) on delete cascade
);
create index notifications_inbox on public.notifications(school_id,user_id,created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from public,anon,authenticated;
grant select on public.notifications to authenticated;
create policy own_notifications on public.notifications for select to authenticated using(user_id=(select auth.uid()) and private.is_member(school_id));

create table public.notification_outbox (
 id uuid primary key default gen_random_uuid(), notification_id uuid not null references public.notifications on delete cascade,
 channel text not null check(channel in ('email','whatsapp')),
 state text not null default 'pending' check(state in ('pending','sending','sent','failed','cancelled')),
 attempts int not null default 0, next_attempt timestamptz not null default now(), claimed_at timestamptz, sent_at timestamptz, error text,
 unique(notification_id,channel)
);
create index notification_queue on public.notification_outbox(next_attempt) where state='pending';
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public,anon,authenticated;

create function private.notify_user(sid uuid,uid uuid,event text,heading text,message text,path text) returns void
language plpgsql set search_path='' as $$
declare nid uuid;
begin
 insert into public.notifications(school_id,user_id,event_key,title,body,href)
 values(sid,uid,event,heading,message,path) on conflict(school_id,user_id,event_key) do nothing returning id into nid;
 if nid is null then return; end if;
 insert into public.notification_outbox(notification_id,channel)
 select nid,'email' from public.memberships where school_id=sid and user_id=uid and email_notifications and email<>''
 union all select nid,'whatsapp' from public.memberships where school_id=sid and user_id=uid and whatsapp_opt_in and whatsapp_number is not null;
end; $$;
revoke all on function private.notify_user(uuid,uuid,text,text,text,text) from public,anon,authenticated;

create function public.notification_preferences(p_school uuid,p_user uuid,p_number text,p_whatsapp boolean,p_email boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_member(p_school) or (p_user is distinct from auth.uid() and not private.is_admin(p_school)) then raise exception 'Access denied'; end if;
 if coalesce(p_whatsapp,false) and nullif(trim(p_number),'') is null then raise exception 'Enter a WhatsApp number'; end if;
 update public.memberships set whatsapp_number=nullif(trim(p_number),''),whatsapp_opt_in=coalesce(p_whatsapp,false),email_notifications=coalesce(p_email,false)
 where school_id=p_school and user_id=p_user;
 if not found then raise exception 'Unknown member'; end if;
end; $$;
revoke all on function public.notification_preferences(uuid,uuid,text,boolean,boolean) from public,anon;
grant execute on function public.notification_preferences(uuid,uuid,text,boolean,boolean) to authenticated;

create function public.mark_notifications_read(p_school uuid,p_id uuid default null) returns void
language sql security definer set search_path='' as $$
 update public.notifications set read_at=coalesce(read_at,now())
 where school_id=p_school and user_id=(select auth.uid()) and private.is_member(p_school) and (p_id is null or id=p_id);
$$;
revoke all on function public.mark_notifications_read(uuid,uuid) from public,anon;
grant execute on function public.mark_notifications_read(uuid,uuid) to authenticated;

create function private.submission_notification() returns trigger
language plpgsql security definer set search_path='' as $$
declare sub public.subjects; room public.classes; uid uuid; term int:=(new.sequence+1)/2; event text;
begin
 if tg_op='UPDATE' and old.status=new.status then return new; end if;
 select * into sub from public.subjects where school_id=new.school_id and id=new.subject_id;
 select * into room from public.classes where school_id=new.school_id and id=sub.class_id;
 event:=gen_random_uuid()::text;
 if new.status='returned' then
  for uid in select sub.teacher_id union select user_id from public.subject_co_teachers where school_id=new.school_id and subject_id=new.subject_id loop
   perform private.notify_user(new.school_id,uid,'returned:'||event,'Marks reopened',room.name||' · '||sub.name||' · Sequence '||new.sequence||': '||new.note,'/submissions?class='||room.id||'&subject='||sub.id||'&term='||term||'&sequence='||new.sequence);
  end loop;
 elsif new.status='submitted' then
  if room.class_master_id is not null and not exists(
   select 1 from public.subjects s where s.school_id=new.school_id and s.class_id=room.id and not exists(select 1 from public.submissions su where su.school_id=new.school_id and su.subject_id=s.id and su.sequence=new.sequence and su.status='submitted')
  ) then
   perform private.notify_user(new.school_id,room.class_master_id,'sequence-ready:'||event,'All marks submitted',room.name||' · Sequence '||new.sequence||' has all subject submissions.','/');
  end if;
  if not exists(select 1 from public.subjects s cross join generate_series(term*2-1,term*2) q(seq) where s.school_id=new.school_id and s.class_id=room.id and not exists(select 1 from public.submissions su where su.school_id=new.school_id and su.subject_id=s.id and su.sequence=q.seq and su.status='submitted')) then
   for uid in select user_id from public.memberships where school_id=new.school_id and (role='admin' or user_id=room.class_master_id) loop
    perform private.notify_user(new.school_id,uid,'term-ready:'||event,'Class ready for approval',room.name||' · Term '||term||' has all submissions.','/');
   end loop;
  end if;
 end if;
 return new;
end; $$;
revoke all on function private.submission_notification() from public,anon,authenticated;
create trigger notify_submission after insert or update of status on public.submissions for each row execute function private.submission_notification();

create function private.deadline_notification() returns trigger
language plpgsql security definer set search_path='' as $$
declare sid uuid; yr text; seq int; uid uuid; deadline timestamptz; event text:=gen_random_uuid()::text;
begin
 if tg_op='DELETE' then sid:=old.school_id;yr:=old.academic_year;seq:=old.sequence;
 else sid:=new.school_id;yr:=new.academic_year;seq:=new.sequence;deadline:=new.closes_at; end if;
 if tg_op='UPDATE' and old.closes_at=new.closes_at then return new; end if;
 for uid in select distinct teacher_id from (
  select s.teacher_id from public.subjects s join public.classes c on c.school_id=s.school_id and c.id=s.class_id where s.school_id=sid and c.academic_year=yr
  union select co.user_id from public.subject_co_teachers co join public.subjects s on s.school_id=co.school_id and s.id=co.subject_id join public.classes c on c.school_id=s.school_id and c.id=s.class_id where co.school_id=sid and c.academic_year=yr
 ) teachers loop
  perform private.notify_user(sid,uid,'deadline:'||event,case when deadline is null then 'Submission deadline cleared' when deadline>now() then 'Submission deadline updated' else 'Submission deadline closed' end,'Sequence '||seq||case when deadline is null then ' is open without a deadline.' else ' closes on '||to_char(deadline at time zone 'Africa/Douala','YYYY-MM-DD HH24:MI')||' WAT.' end,'/submissions?term='||((seq+1)/2)||'&sequence='||seq);
 end loop;
 if tg_op='DELETE' then return old; end if; return new;
end; $$;
revoke all on function private.deadline_notification() from public,anon,authenticated;
create trigger notify_deadline after insert or update or delete on public.sequence_deadlines for each row execute function private.deadline_notification();

-- Called by the authenticated server-side scheduler, never by a browser.
create function public.queue_deadline_reminders() returns void
language plpgsql security definer set search_path='' as $$
declare row_data record;
begin
 for row_data in
  select distinct d.school_id,d.sequence,d.closes_at,d.academic_year,teacher.user_id
  from public.sequence_deadlines d join public.schools sc on sc.id=d.school_id and sc.year=d.academic_year
  join public.classes c on c.school_id=d.school_id and c.academic_year=d.academic_year
  join public.subjects s on s.school_id=c.school_id and s.class_id=c.id
  cross join lateral(select s.teacher_id user_id union select co.user_id from public.subject_co_teachers co where co.school_id=s.school_id and co.subject_id=s.id) teacher
  where d.closes_at>now() and d.closes_at<=now()+interval '24 hours' and not exists(select 1 from public.submissions su where su.school_id=d.school_id and su.subject_id=s.id and su.sequence=d.sequence and su.status='submitted')
 loop
  perform private.notify_user(row_data.school_id,row_data.user_id,'reminder:'||row_data.academic_year||':'||row_data.sequence||':'||row_data.closes_at,'Submission deadline approaching','Sequence '||row_data.sequence||' closes within 24 hours. Please submit remaining marks.','/submissions?term='||((row_data.sequence+1)/2)||'&sequence='||row_data.sequence);
 end loop;
end; $$;
revoke all on function public.queue_deadline_reminders() from public,anon,authenticated;
grant execute on function public.queue_deadline_reminders() to service_role;

create function public.claim_notification_delivery(p_channels text[],p_limit int default 10) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 -- Uncertain WhatsApp outcomes are not automatically resent after a worker crash.
 update public.notification_outbox set state='failed',error='Delivery outcome unknown; review before retry'
 where state='sending' and claimed_at<now()-interval '15 minutes';
 with jobs as (
  select o.id from public.notification_outbox o join public.notifications n on n.id=o.notification_id
  join public.memberships m on m.school_id=n.school_id and m.user_id=n.user_id
  where o.state='pending' and o.next_attempt<=now() and o.channel=any(p_channels)
   and ((o.channel='email' and m.email_notifications) or (o.channel='whatsapp' and m.whatsapp_opt_in and m.whatsapp_number is not null))
  order by o.next_attempt for update of o skip locked limit least(greatest(p_limit,1),20)
 ), claimed as (
  update public.notification_outbox o set state='sending',claimed_at=now(),attempts=attempts+1 from jobs where o.id=jobs.id returning o.*
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'channel',o.channel,'attempts',o.attempts,'title',n.title,'body',n.body,'href',n.href,'email',m.email,'phone',m.whatsapp_number,'school',s.name)), '[]'::jsonb) into result
 from claimed o join public.notifications n on n.id=o.notification_id join public.memberships m on m.school_id=n.school_id and m.user_id=n.user_id join public.schools s on s.id=n.school_id;
 return result;
end; $$;
revoke all on function public.claim_notification_delivery(text[],int) from public,anon,authenticated;
grant execute on function public.claim_notification_delivery(text[],int) to service_role;

create function public.finish_notification_delivery(p_id uuid,p_success boolean,p_error text,p_retry boolean) returns void
language sql security definer set search_path='' as $$
 update public.notification_outbox set state=case when p_success then 'sent' when p_retry and attempts<3 then 'pending' else 'failed' end,
 sent_at=case when p_success then now() end,error=left(p_error,500),next_attempt=now()+interval '10 minutes'
 where id=p_id and state='sending';
$$;
revoke all on function public.finish_notification_delivery(uuid,boolean,text,boolean) from public,anon,authenticated;
grant execute on function public.finish_notification_delivery(uuid,boolean,text,boolean) to service_role;
