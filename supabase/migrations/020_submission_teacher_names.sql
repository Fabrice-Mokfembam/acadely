-- Only real teacher accounts appear in class submission progress.
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('private.teaching_snapshot(uuid,text)'::regprocedure);
 updated:=replace(definition,'from public.memberships m where m.school_id = p_school','from public.memberships m where m.school_id = p_school and m.role = ''teacher''');
 if updated=definition then raise exception 'Class progress teacher projection not found'; end if;
 execute updated;
end $$;
