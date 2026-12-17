# DEPLOY.md — 학식샷 배포 방법

다음에 내가, 또는 새 AI 세션이 같은 배포를 다시 할 수 있도록 순서를 한 장에 남긴다.
(강의노트 10 · 10.2절 형식. 비밀값은 이름만 적고 값은 적지 않는다.)

## 구성

- **갈래: A — Vercel + Supabase** (PaaS + BaaS, 서버를 직접 관리하지 않음)
- 화면: https://haksikshot.vercel.app — 빌드 없는 정적 파일(HTML·CSS·JS)을 Vercel CDN이 나눠 줌
- 백엔드: 따로 서버를 두지 않고 Supabase가 맡음 (프론트가 Supabase에 직접 붙는 구성)
  - DB: Supabase Postgres (서울 리전 `ap-northeast-2`), 데이터 보호는 RLS 규칙
  - 로그인: Supabase Auth 익명 로그인
  - 사진: Supabase Storage `photos` 버킷 (이미지만, 2MB 이하)
  - AI 사진 확인: Supabase Edge Function `verify-photo` → Google Gemini
- 헬스 체크: https://haksikshot.vercel.app/api/health (Vercel 함수 `api/health.js`, DB까지 읽고 200 / 실패 503)
- 개발·평가 환경: `docker compose up -d` → http://localhost:8080 (화면·API 게이트웨이·Postgres·Auth·Storage·Edge Function 전부. 운영 DB와 분리)

### 왜 갈래 A인가

- 학식샷은 이미 백엔드를 Supabase(DB·인증·저장소·서버 함수)에 맡기는 구조라, 따로 띄울 API 서버가 없다. EC2 한 대를 빌려도 돌릴 것은 nginx뿐이다.
- 카드 등록 없이 무료 플랜 안에서 운영할 수 있고, 사용자가 없는 시간에는 돈이 들지 않는다(사용량 과금).
- `main`에 머지하면 자동 배포되고 PR마다 미리보기 주소가 생겨, 사용성 테스트를 하면서 계속 고치기 좋다.
- 정석 구성(갈래 B)에서 배울 Docker·네트워크·방화벽은 로컬 `docker compose`(전체 스택 7개 컨테이너)와 CI에서 다룬다.

## 여섯 단계로 본 학식샷 배포 (강의노트 5.1절)

| 단계 | 학식샷에서 하는 일 | 누가 |
|---|---|---|
| ① 준비 | Supabase 주소·공개 키는 `config.js`(공개용), 비밀값은 Supabase 비밀값과 `.env`로 분리. Compose에서는 `docker/40-config-js.sh`가 로컬 주소로 바꿔 넣음 | 코드 |
| ② 빌드 | 빌드 단계 없음 (정적 파일 그대로). `vercel.json`·`.vercelignore`로 배포할 파일과 헤더만 정함 | — |
| ③ 전달 | PR을 `main`에 squash 머지 → Vercel이 GitHub에서 받아 감 | Vercel |
| ④ 설정 | Vercel: 필수 환경변수 없음 (선택: 헬스 체크용 `SUPABASE_URL`, `SUPABASE_ANON_KEY`). Supabase: Edge Function 비밀값 | 사람이 대시보드에서 |
| ⑤ 실행·연결 | DB 표는 `supabase/migrations/` 순서대로 적용, 서버 함수는 `supabase functions deploy` | 사람 확인 후 |
| ⑥ 확인 | `/api/health` 200, 화면에서 메뉴·먹음 체크, Vercel·Supabase 로그 | 사람 + CI |

## 배포 방법

```text
기능 브랜치 → PR → CI 3종 통과(필수) → squash 머지 → Vercel 자동 운영 배포
                └ PR마다 Vercel 미리보기 주소(로그인 필요)
```

- `main`은 보호 규칙으로 직접 push·강제 push·삭제가 막혀 있고, CI(`e2e`·`build-and-run`·`scan`)를 통과해야 머지된다.
- 화면만 바뀌는 변경은 머지로 끝. DB나 서버 함수가 바뀌면 아래를 추가로 한다.

```bash
# 한 번만: Supabase CLI 로그인과 프로젝트 연결 (토큰은 내 컴퓨터에만)
supabase login
supabase link --project-ref wdbvebzuzomhwqjqnfja

# DB 구조 변경 (supabase/migrations/ 의 새 파일만 순서대로 적용됨)
supabase db push

# 서버 함수 변경 (함수가 직접 로그인 확인을 하므로 JWT 검사는 끔)
supabase functions deploy verify-photo --no-verify-jwt
```

## 환경변수와 비밀값 (값은 적지 않는다)

| 이름 | 어디서 쓰나 | 어디에 넣었나 | 공개 여부 |
|---|---|---|---|
| Supabase URL · 공개 키(anon) | 브라우저 앱 | `config.js` (저장소) | 공개용. 권한은 RLS가 막음 |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | 헬스 체크 함수 (선택) | Vercel 환경변수 | 공개용 (없으면 `config.js`와 같은 값) |
| `GEMINI_API_KEY` | `verify-photo` | Supabase → Edge Functions → Secrets | **비밀** |
| `GEMINI_PRIMARY_MODEL`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | `verify-photo` 모델 순서 (2026-12-17부터 운영 `GEMINI_PRIMARY_MODEL=gemini-3.5-flash-lite`: 3.6·3.8-flash가 9~10초 시간 초과) | Supabase Secrets | 비밀 아님 |
| `FOOD_DAILY_LIMIT`, `SOLD_DAILY_LIMIT` | 1인 하루 AI 확인 횟수 (기본 5·10) | Supabase Secrets | 비밀 아님 |
| `SUPABASE_SERVICE_ROLE_KEY` | `verify-photo` 안에서만 | Supabase가 자동으로 넣음 | **비밀** (저장소·화면에 없음) |
| `GEMINI_API_KEY`, `WEB_PORT`, `PUBLIC_URL` | 로컬 Docker | `.env` (Git에 없음, `.env.example` 참고) | 키는 비밀 |

- 저장소의 모든 커밋은 `secrets` 워크플로(gitleaks)가 PR마다 검사한다. 커밋 작성자 이메일은 GitHub noreply만 허용.

## DB

- **마이그레이션**: `supabase/migrations/` (baseline → storage 정책 → 판매 여부 → 외래 키 → 설문 → … → 설문 집계 비공개). 운영 DB를 대시보드에서 손으로 고치지 않는다.
- **설문 결과 확인**: 대시보드 SQL 편집기에서 `select public.survey_summary();` (읽기만 하는 조회. 앱 사용자는 실행 권한 없음).
- **시드**: `supabase/seed.sql` (메뉴 43개). 로컬 Docker DB에만 넣는다.
- **백업**: 무료 플랜은 백업을 내려받을 수 없어서 직접 뜬다. Connect 화면의 **Session pooler(5432)** 주소를 이 터미널에서만 잠깐 쓴다.

```bash
export DB='<Connect 화면의 Session pooler 주소, 비밀번호 포함>'   # postgresql://postgres.wdbvebzuzomhwqjqnfja:…@…pooler.supabase.com:5432/postgres
docker run --rm postgres:17 pg_dump "$DB" -n public --no-owner -Fc > haksikshot-$(date +%F).dump
# 복구 (빈 DB에): docker run --rm -i postgres:17 pg_restore -d "$DB" --no-owner < haksikshot-2026-12-01.dump
```

- 백업 파일은 사용자 기록이 들어 있으므로 GitHub에 올리지 않는다.
- **일시 정지 주의**: Supabase 무료 프로젝트는 약 1주일 동안 활동이 없으면 멈춘다. 사용성 테스트 기간과 12/18 발표 전날에 접속해 확인한다.

## 확인과 로그

| 어디 | 무엇을 보나 |
|---|---|
| https://haksikshot.vercel.app/api/health | `{"ok":true,"db":true,...}` 이면 정상, 503이면 DB 연결 문제 |
| Vercel → Deployments / Logs | 배포 성공 여부, 헬스 함수 로그 |
| Supabase → Logs (Edge Functions) | AI 사진 확인 실패 원인 (예: Gemini 503 혼잡, 시간 초과) |
| Supabase → Advisors | RLS·보안 경고 |
| `docker compose ps` · `docker compose logs -f` | 로컬 컨테이너 상태 |
| 브라우저 F12 Console | CSP 차단, 화면 오류 |

## 되돌리기

- **화면**: Vercel → Deployments에서 잘 돌던 배포를 골라 **Instant Rollback** (또는 `vercel rollback`).
- **잘 돌던 버전 표시**: 커밋 `0045c06` (2026-12-01 배포 기준, 5개 언어·밥톨이 첫 화면·헬스 체크까지). `git checkout 0045c06`으로 그때 코드를 볼 수 있다. GitHub Releases에서 이 커밋에 `v1.0` 태그를 붙이면 같은 버전을 가리킨다(태그 생성은 사람이 한다).
- **서버 함수**: 그 커밋의 `supabase/functions/verify-photo/index.ts`로 다시 `functions deploy`.
- **DB**: 마이그레이션은 앞으로만 간다. 잘못 바꿨으면 되돌리는 마이그레이션을 새로 만들고, 데이터가 망가졌으면 백업으로 복구한다.

## 비용과 정리

- Vercel Hobby(무료), Supabase Free, Gemini API 무료 등급. 카드 등록 없음, 시간 과금 리소스 없음.
- 비용 폭주 방지: AI 확인은 1인 하루 사진 5회·품절 10회, 사진은 2MB·이미지 형식만.
- 12/18 발표 뒤: 계속 운영할지 정하고, 아니면 Supabase 프로젝트 일시 정지 → Vercel 프로젝트 정리. 블로그용 화면은 지우기 전에 캡처.

## AI에게 맡긴 범위

- **AI(Claude Code)가 한 일**: 코드·테스트·CI 작성, PR 생성과 CI 확인 후 머지, 마이그레이션·서버 함수 배포, 운영 화면 확인, 커밋 전수 점검.
- **사람이 확인하고 한 일**: GitHub 보호 규칙·브랜치 정리·이메일 비공개 설정, 커밋 히스토리 재작성(강제 push) 승인, Gemini API 키 발급, Vercel·Supabase·GitHub 계정 연결.
- 규칙: 리소스 삭제·히스토리 재작성·운영 DB 쓰기·결제는 사람이 확인한 뒤에만. 키와 비밀번호는 대화·코드·로그에 남기지 않는다.
