-- '양' 평가 집계: 학생들이 남긴 양(적음/보통/많음) 개수를 메뉴별로 센다.
-- 예전에는 화면이 '내 평가'만 보고 영양성분을 보정해서, 안내 문구("학생들이 남긴 '양' 평가 반영")와 실제가 달랐다.
-- menu_rating과 같은 방식: 내 평가는 화면이 따로 더하므로 여기서는 뺀다. 후기 읽기 정책(reviews read)을 그대로 따른다(SECURITY INVOKER).
create or replace function public.menu_portion()
returns table(menu_id text, small integer, normal integer, large integer)
language sql stable set search_path to 'public'
as $$
  select r.menu_id,
         (count(*) filter (where r.feedback->>'portion' = '적음'))::int,
         (count(*) filter (where r.feedback->>'portion' = '보통'))::int,
         (count(*) filter (where r.feedback->>'portion' = '많음'))::int
  from reviews r
  where r.user_id is distinct from (select auth.uid())
    and r.feedback->>'portion' in ('적음', '보통', '많음')
  group by r.menu_id
$$;

revoke execute on function public.menu_portion() from public, anon;
grant execute on function public.menu_portion() to authenticated;
