-- Exclude administrator placeholder assignments from newly approved report snapshots.
do $$
declare definition text; updated text;
begin
 definition:=pg_get_functiondef('private.compute_paired_results(uuid,uuid,int)'::regprocedure);
 updated:=replace(definition,'mb.name teacher','case when mb.role=''teacher'' then mb.name else coalesce((select m.name from public.subject_co_teachers co join public.memberships m on m.school_id=co.school_id and m.user_id=co.user_id where co.school_id=sub.school_id and co.subject_id=sub.id and m.role=''teacher'' order by m.name,m.user_id limit 1),'''') end teacher');
 if updated=definition then raise exception 'Report teacher projection not found'; end if;
 execute updated;
end $$;
