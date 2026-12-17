# 요구사항 추적표

요구사항마다 구현 위치와 그것을 검증하는 자동 테스트를 연결했다. 테스트는 PR마다 GitHub Actions(`e2e`)에서 Docker Compose로 띄운 로컬 스택에 대해 돈다(운영 DB 미사용). 실행 기록: [Actions → e2e](https://github.com/kevin946846-cloud/haksikshot/actions/workflows/e2e.yml)

검증 상태: **자동** = E2E가 매 PR 확인 · **부분** = 일부 경로만 자동 · **수동** = 사람이 확인

| ID | 요구사항 | 구현 | 검증 (tests/e2e/specs) | 상태 |
|---|---|---|---|---|
| REQ-01 | 분류별 메뉴판 조회, 가격·별점 정렬 | `js/views.js` `renderMenus`, `index.html` | `01-flows` 정렬, 탭 전환 | 자동 |
| REQ-02 | 메뉴판을 DB에서 관리 (가격 변경·판매 중단을 재배포 없이 반영) | `sync.js` `menusQuery`, `menus.on_sale` | `07-menus` 3개 | 자동 |
| REQ-03 | 첫 화면: 캐릭터가 묻고, 누르면 메뉴판·분류로 이동, 시간대별 표정 | `js/views.js` `renderIntro`, `js/events.js` `closeIntro`, `js/mascot.js` | `01-flows` 인트로 2개, `11-english` 시간대 | 자동 |
| REQ-04 | 메뉴 상세: 사진, 영양, 소개·맵기·재료 | `js/views.js` `renderDetail`, `js/menu-info.js` | `01-flows` 상세, `11-english` 소개 | 자동 |
| REQ-05 | 먹음 체크: 하루 아침·점심·저녁 최대 3번 | `js/events.js`, `meals` PK·UNIQUE | `01-flows` 먹음 체크·취소, `02-critical` C1 | 자동 |
| REQ-06 | 별점·후기: 1인 메뉴당 1개, 먹음 인증 표시, 글은 글자로만 | `sync.js` upsert, `reviews` PK·트리거, `esc()` | `01-flows` 별점, `02-critical` C2 | 자동 |
| REQ-07 | 다른 학생 평가 합산: 평균 별점, 후기, 투표 수 | DB 함수 `menu_rating`·`recent_reviews`·`vote_counts` | `05-aggregate` 두 사람 집계 | 자동 |
| REQ-08 | 영양 추정에 학생 전체 '양' 평가 다수결 반영, 근거 표시 | `js/views.js` `portionInfo`·`nut`, DB 함수 `menu_portion` | `05-aggregate` '양' 평가 3명 | 자동 |
| REQ-09 | 사진 올리기: 먹음 체크한 메뉴만, AI로 메뉴 일치 확인 (미확인 사진은 다시 확인·교체 가능) | `supabase/functions/verify-photo` | `03-security` 거절 경로, `11-english` 서버 응답, `14-photo-recheck` | 부분 (AI 판정 성공 경로는 Gemini 키가 없는 CI에서 확인 불가 → 운영 로그로 수동 확인) |
| REQ-10 | 품절 제보: 사진·AI 확인 필수, 매일 19시 초기화 | `verify-photo`, `purgeSold` | `03-security`, `02-critical` C3 | 부분 (AI 성공 경로 수동) |
| REQ-11 | 추천: 다이어트·벌크업·가성비, 주간 가성비 투표(이번 주만) | `js/views.js` `renderReco`, `votes` 트리거 | `01-flows` 투표, `03-security` 주차 | 자동 |
| REQ-12 | 내 입맛 분석·식사 기록 | `js/views.js` `renderTaste` | `01-flows` 먹음 체크 1/3 (분석 계산 자체는 테스트 없음) | 부분 |
| REQ-13 | 랭킹·메뉴 월드컵 | `js/worldcup.js`, `wc_stats` | `01-flows` 월드컵, `05-aggregate` 월드컵 | 자동 |
| REQ-14 | 복구 코드로 다른 기기에 기록 옮기기 | `sync.js`, `create_recovery_code`·`restore_account` | `02-critical` C4, `03-security` | 자동 |
| REQ-15 | 5개 언어, 키오스크용 한국어 이름 병기 | `js/i18n.js`, `js/i18n-more.js`, `js/menu-i18n.js` | `11-english` 4개 (화면 4개 번역 누락 0) | 자동 (번역 품질은 수동 검수 필요) |
| REQ-16 | 서버 장애·외부 CDN 차단에도 메뉴판 표시 | 내장 메뉴, 기기 캐시, `vendor/` | `02-critical` C5, `04-offline` | 자동 |
| REQ-17 | 해외 시간대 기기에서도 한국 시간 기준 | `js/core.js` `kst` | `06-timezone` | 자동 |
| REQ-18 | 서버 규칙: 남의 기록·가짜 품절·잘못된 값·AI 남용 차단 | RLS, FK·CHECK, `ai_quota_take` | `03-security` 7개 | 자동 |
| REQ-19 | 개인정보 안내, 공유 미리보기·파비콘 | `privacy.html`, `index.html` head | `10-privacy` | 자동 |
| REQ-20 | 사용 평가 설문(SUS·NPS)과 결과 집계 (결과 화면은 링크로만) | `survey.html`, `survey_summary` | `09-survey` | 자동 |
| REQ-21 | 메뉴 아이콘 43개, 캐릭터 표정 | `js/icons.js`, `js/mascot.js` | `08-icons` 3개 | 자동 |
| REQ-22 | 배포: 헬스 체크, 보안 헤더, 비밀값 분리 | `api/health.js`, `vercel.json` | `12-deploy` 3개, `docker` 워크플로 | 자동 |
| REQ-23 | 개인정보·비밀값이 저장소에 들어가지 않음 | `.gitleaks.toml` | `secrets` 워크플로 | 자동 |
| REQ-24 | 실제 사용자에게 쓸모 있음 | — | 사용성 테스트 (설문 응답·과업 성공률) | **수동, 진행 중** |
