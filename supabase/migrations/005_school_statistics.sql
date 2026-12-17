create function public.school_statistics(p_school uuid, p_term integer) returns jsonb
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
      left join public.approvals a on a.school_id = p_school and a.class_id = r.id and a.term = p_term
      left join lateral (select (result->>'average')::numeric as value from jsonb_array_elements(a.results) result) score on true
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
      left join public.submissions first on first.school_id = p_school and first.subject_id = s.id and first.sequence = p_term * 2 - 1
      left join public.submissions second on second.school_id = p_school and second.subject_id = s.id and second.sequence = p_term * 2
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
            when period.name = 'first' and s.first_submitted and m1.status <> 'exempt' then coalesce(m1.value, 0)
            when period.name = 'second' and s.second_submitted and m2.status <> 'exempt' then coalesce(m2.value, 0)
            when period.name = 'term' and s.first_submitted and s.second_submitted
              and m1.status <> 'exempt' and m2.status <> 'exempt'
              then (coalesce(m1.value, 0) + coalesce(m2.value, 0)) / 2
          end as value,
          case period.name
            when 'first' then s.first_submitted and m1.status = 'exempt'
            when 'second' then s.second_submitted and m2.status = 'exempt'
            else s.first_submitted and s.second_submitted and m1.status = 'exempt' and m2.status = 'exempt'
          end as exempt
        from public.students st
        left join public.marks m1 on m1.school_id = p_school and m1.student_id = st.id and m1.subject_id = s.id and m1.sequence = p_term * 2 - 1
        left join public.marks m2 on m2.school_id = p_school and m2.student_id = st.id and m2.subject_id = s.id and m2.sequence = p_term * 2
        where st.school_id = p_school and st.class_id = s.class_id
          and case period.name when 'first' then s.first_submitted when 'second' then s.second_submitted else s.first_submitted and s.second_submitted end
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
