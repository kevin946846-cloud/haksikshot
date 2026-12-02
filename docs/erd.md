# 데이터 설계 (ERD)와 무결성

출처: `supabase/migrations/` (운영 DB와 로컬 Docker DB가 같은 파일로 만들어진다). 2026-12-03 기준.

## ERD

```mermaid
erDiagram
  AUTH_USERS ||--o{ MEALS : "먹음 체크"
  AUTH_USERS ||--o{ REVIEWS : "별점·후기"
  AUTH_USERS ||--o{ VOTES : "가성비 투표"
  AUTH_USERS ||--o{ WC_RUNS : "월드컵 결과"
  AUTH_USERS ||--o| RECOVERY : "복구 코드"
  AUTH_USERS ||--o| SURVEY_RESPONSES : "사용 평가"
  MENUS ||--o{ MEALS : ""
  MENUS ||--o{ REVIEWS : ""
  MENUS ||--o{ VOTES : ""
  MENUS ||--o| PHOTOS : "최근 사진 1장"
  MENUS ||--o| SOLD : "오늘 품절 1건"

  MENUS {
    text id PK "i1·y1·b1 형식"
    text category "일품|양식|분식 (CHECK)"
    text name
    int price
    int market_price
    int kcal_protein_carbs_sugar "메뉴 이름 기준 추정"
    text_arr tags
    bool on_sale "판매 중단은 지우지 않고 false"
  }
  MEALS {
    uuid user_id PK,FK
    date day PK "한국 시간"
    text slot PK "아침|점심|저녁 (CHECK)"
    text menu_id FK "UNIQUE(user_id, day, menu_id)"
  }
  REVIEWS {
    uuid user_id PK,FK
    text menu_id PK,FK
    int stars "1~5 (CHECK)"
    text body "200자 이하 (CHECK)"
    jsonb feedback "양·간·맵기 등 선택 평가"
    bool verified "먹음 인증, 트리거가 계산"
  }
  VOTES {
    uuid user_id PK,FK
    text week PK "이번 주만 (트리거)"
    text menu_id PK,FK
    int v "1|-1 (CHECK)"
  }
  PHOTOS {
    text menu_id PK,FK
    text path
    uuid uploaded_by
    bool verified "AI 확인 여부"
    jsonb nutrition "사진 기준 AI 추정"
    text portion
  }
  SOLD {
    text menu_id PK,FK
    uuid reported_by
    bool verified
    text proof_path
  }
  WC_RUNS {
    bigint id PK
    uuid user_id FK
    text theme
    text winner
    jsonb log
  }
  RECOVERY {
    uuid user_id PK,FK
    text code_hash UK "원문 코드는 저장 안 함"
  }
  AI_CALLS {
    bigint id PK
    uuid user_id
    text kind "food|sold (CHECK)"
  }
  RANK_HIST {
    text week PK
    jsonb ord "주차별 가성비 순위"
  }
  SURVEY_RESPONSES {
    uuid user_id PK,FK
    jsonb answers
  }
```

## 요구사항 ↔ DB 제약 ↔ 검증

규칙을 화면 코드에만 두면 서버에 직접 요청해서 우회할 수 있다. 그래서 지켜야 할 규칙은 DB 제약으로 걸고, E2E에서 화면 우회(직접 요청)로 위반을 시도해 막히는지 확인한다.

| 요구사항 | DB 제약 | 위반 시 | 검증 테스트 |
|---|---|---|---|
| 하루 아침·점심·저녁 최대 3번 | `meals` PK `(user_id, day, slot)` + `slot` CHECK | 4번째·같은 끼니 중복은 거절 | `02-critical` C1 |
| 같은 메뉴를 하루에 두 번 먹음 체크하지 않음 | `meals` UNIQUE `(user_id, day, menu_id)` | 거절 | `02-critical` C1 |
| 한 사람이 메뉴당 후기 1개 | `reviews` PK `(user_id, menu_id)`, 앱은 upsert | 두 번째는 덮어씀 | `02-critical` C2 |
| 별점 1~5, 후기 200자 | `reviews` CHECK 2개 | 거절 | `03-security` |
| 없는 메뉴로 기록 금지 | 메뉴를 가리키는 5개 표에 FK → `menus.id` | 거절 | `03-security` |
| 투표는 이번 주만, 추천/비추천만 | `votes` 트리거 + `v` CHECK | 거절 | `03-security` |
| 먹음 인증은 사용자가 조작 불가 | `reviews_bi` 트리거가 `verified`를 매번 계산 | 사용자가 보낸 값 무시 | `01-flows` 먹음 체크 취소 |
| 복구 코드 원문은 저장하지 않음 | `recovery.code_hash` UNIQUE, 해시만 | — | `02-critical` C4 |
| 메뉴당 최근 사진 1장, 품절 1건 | `photos`·`sold` PK = `menu_id` | 새 사진이 교체 | 서버 함수 `verify-photo` |

## 삭제 정책을 이렇게 정한 이유

| 관계 | 정책 | 이유 |
|---|---|---|
| 사용자 → 기록 (`meals`·`reviews`·`votes`·`wc_runs`·`recovery`·`survey_responses`) | `ON DELETE CASCADE` | 익명 계정을 지우면 그 사람 기록도 남지 않아야 함 (개인정보) |
| 메뉴 → 기록 (`meals`·`reviews`·`votes`·`photos`·`sold`) | `ON DELETE RESTRICT`, `ON UPDATE CASCADE` | 메뉴를 지우면 지난 먹음 기록·후기가 이름을 잃는다. 판매 중단은 행을 지우지 않고 `on_sale = false`로 |
| `photos.uploaded_by`, `sold.reported_by` | FK 없음 | 서버 함수가 쓰는 값이고, 사진·품절은 사용자가 사라져도 메뉴 정보로 남아야 함 |

## 인덱스

| 인덱스 | 쓰는 곳 |
|---|---|
| `meals(created_at desc)`, `meals(menu_id)` | 이번 주 많이 먹은 메뉴 집계, FK 조회 |
| `reviews(menu_id)` | 메뉴별 별점·'양' 평가 집계 (`menu_rating`, `menu_portion`) |
| `votes(week, menu_id)` | 주차별 투표 집계 |
| `ai_calls(user_id, kind, created_at)` | 하루 AI 확인 횟수 확인 |
| `sold(created_at desc)`, `photos(created_at desc)` | 19시 이후 품절, 최근 사진 |

## 집계는 DB에서

평균 별점(`menu_rating`), '양' 평가 개수(`menu_portion`), 투표 수(`vote_counts`), 월드컵 승패(`wc_stats`), 주간 판매(`weekly_sales`)는 DB 함수로 계산해 메뉴별 결과만 내려 준다. 예전에는 후기 수천 개를 통째로 받아 화면에서 계산했다.
