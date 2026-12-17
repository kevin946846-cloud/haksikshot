-- 설문 집계(survey_summary)를 개발자만 보도록: 앱 사용자(anon·authenticated)의 실행 권한 회수
-- 집계에는 주관식 답변 원문이 들어 있어 공개 화면에 두지 않는다.
-- 개발자 확인: Supabase 대시보드 SQL 편집기에서  select public.survey_summary();
revoke execute on function public.survey_summary() from anon, authenticated;
