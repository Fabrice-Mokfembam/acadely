-- Select external delivery using the stored contact details.
create or replace function private.notify_user(sid uuid,uid uuid,event text,heading text,message text,path text) returns void
language plpgsql set search_path='' as $$
declare nid uuid;
begin
 insert into public.notifications(school_id,user_id,event_key,title,body,href)
 values(sid,uid,event,heading,message,path) on conflict(school_id,user_id,event_key) do nothing returning id into nid;
 if nid is null then return; end if;
 insert into public.notification_outbox(notification_id,channel)
 select nid,case when whatsapp_number is not null then 'whatsapp' else 'email' end
 from public.memberships
 where school_id=sid and user_id=uid and active and (whatsapp_number is not null or email<>'');
end; $$;

-- Older clients can still update the contact number. Delivery follows the
-- available contact details regardless of the legacy preference arguments.
create or replace function public.notification_preferences(p_school uuid,p_user uuid,p_number text,p_whatsapp boolean,p_email boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_member(p_school) or (p_user is distinct from auth.uid() and not private.is_admin(p_school)) then raise exception 'Access denied'; end if;
 update public.memberships set whatsapp_number=nullif(trim(p_number),''),
 whatsapp_opt_in=nullif(trim(p_number),'') is not null,email_notifications=email<>''
 where school_id=p_school and user_id=p_user;
 if not found then raise exception 'Unknown member'; end if;
end; $$;

create or replace function public.claim_notification_delivery(p_channels text[],p_limit int default 10) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 update public.notification_outbox set state='failed',error='Delivery outcome unknown; review before retry'
 where state='sending' and claimed_at<now()-interval '15 minutes';
 with jobs as (
  select o.id from public.notification_outbox o join public.notifications n on n.id=o.notification_id
  join public.memberships m on m.school_id=n.school_id and m.user_id=n.user_id
  where o.state='pending' and o.next_attempt<=now() and o.channel=any(p_channels) and m.active
   and ((o.channel='email' and m.email<>'' and m.whatsapp_number is null) or (o.channel='whatsapp' and m.whatsapp_number is not null))
  order by o.next_attempt for update of o skip locked limit least(greatest(p_limit,1),20)
 ), claimed as (
  update public.notification_outbox o set state='sending',claimed_at=now(),attempts=attempts+1 from jobs where o.id=jobs.id returning o.*
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'channel',o.channel,'attempts',o.attempts,'title',n.title,'body',n.body,'href',n.href,'email',m.email,'phone',m.whatsapp_number,'school',s.name)), '[]'::jsonb) into result
 from claimed o join public.notifications n on n.id=o.notification_id join public.memberships m on m.school_id=n.school_id and m.user_id=n.user_id join public.schools s on s.id=n.school_id;
 return result;
end; $$;
