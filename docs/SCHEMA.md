# GF2 Comps - 데이터베이스 스키마 설계 문서

## 1. 개요

소녀전선2: 망명(Girls' Frontline 2: Exilium) 캐릭터 조합 공유 커뮤니티의 PostgreSQL 데이터베이스 스키마입니다.
Supabase 호환 PostgreSQL을 기반으로 설계되었으며, Row Level Security(RLS)와 Realtime 구독을 활용합니다.

**주요 설계 원칙:**
- 비회원/회원 모두 참여 가능한 개방형 커뮤니티
- 투표 집계는 트리거 기반 비정규화로 읽기 성능 최적화
- 통계 데이터는 Materialized View로 주기적 갱신
- RLS로 데이터 접근을 행 단위로 제어

---

## 2. ER 다이어그램

```
┌─────────────────┐
│   game_patches   │
│─────────────────│
│ id (PK)         │
│ version (UQ)    │
│ is_current      │
└─────────────────┘

┌─────────────────┐       ┌──────────────────┐       ┌─────────────────┐
│   characters     │──┐   │   weapons         │       │ character_skills │
│─────────────────│  │   │──────────────────│       │─────────────────│
│ id (PK)         │  │   │ id (PK)          │       │ id (PK)         │
│ name_ko         │  │   │ name_ko          │       │ character_id(FK)│──┐
│ name_en         │  │   │ type             │       │ name            │  │
│ class (ENUM)    │  │   │ rarity           │       │ skill_type      │  │
│ phase_type(ENUM)│  │   │ character_id(FK) │───┐   └─────────────────┘  │
│ rarity (ENUM)   │  │   │ stats (JSONB)    │   │                        │
│ stats (JSONB)   │  │   └──────────────────┘   │                        │
└─────────────────┘  │                           │                        │
        │            │                           │                        │
        │            └───────────────────────────┴────────────────────────┘
        │
        │   ┌────────────────────────────────────────────────────────┐
        │   │                                                        │
        ▼   ▼                                                        │
┌──────────────────────┐     ┌────────────────────┐                  │
│   compositions        │────▶│ composition_slots   │                  │
│──────────────────────│     │────────────────────│                  │
│ id (PK)              │     │ id (PK)            │                  │
│ title                │     │ composition_id(FK) │                  │
│ description          │     │ slot_order (1-5)   │                  │
│ author_user_id (FK)  │     │ character_id (FK)  │──────────────────┘
│ author_nickname      │     │ weapon_id (FK)     │
│ author_password_hash │     │ role_note          │
│ view_count           │     └────────────────────┘
│ upvote_count         │
│ downvote_count       │     ┌────────────────────┐
│ patch_version        │────▶│ composition_tags    │
│ is_hidden            │     │────────────────────│
└──────────────────────┘     │ id (PK)            │
        │                    │ composition_id(FK) │
        │                    │ tag (ENUM)         │
        │                    └────────────────────┘
        │
        │                    ┌─────────────────────────┐
        ├───────────────────▶│ composition_alternatives │
        │                    │─────────────────────────│
        │                    │ id (PK)                 │
        │                    │ composition_id (FK)     │
        │                    │ slot_order              │
        │                    │ character_id (FK)       │
        │                    │ note                    │
        │                    └─────────────────────────┘
        │
        │                    ┌────────────────────┐
        ├───────────────────▶│ composition_votes   │
        │                    │────────────────────│
        │                    │ id (PK)            │
        │                    │ composition_id(FK) │
        │                    │ user_id (FK)       │
        │                    │ voter_ip           │
        │                    │ vote_type (ENUM)   │
        │                    │ UQ(comp, user)     │
        │                    │ UQ(comp, ip)       │
        │                    └────────────────────┘
        │
        │                    ┌────────────────────┐     ┌────────────────┐
        └───────────────────▶│ comments            │────▶│ comment_votes   │
                             │────────────────────│     │────────────────│
                             │ id (PK)            │     │ id (PK)        │
                             │ composition_id(FK) │     │ comment_id(FK) │
                             │ parent_id (FK,self)│     │ user_id (FK)   │
                             │ user_id (FK)       │     │ voter_ip       │
                             │ author_nickname    │     └────────────────┘
                             │ content            │
                             │ upvote_count       │
                             │ is_hidden          │
                             └────────────────────┘


┌─────────────────┐     ┌────────────────────┐     ┌─────────────────┐
│   auth.users     │────▶│ profiles            │     │ badges          │
│ (Supabase 내장)  │     │────────────────────│     │─────────────────│
│─────────────────│     │ id (PK, FK)        │     │ id (PK)         │
│ id              │     │ nickname           │     │ name            │
│ email           │     │ avatar_url         │     │ condition_type  │
│ ...             │     │ badge_ids (UUID[]) │────▶│ condition_value │
                  │     │ total_compositions │     └─────────────────┘
                  │     │ total_upvotes      │
                  │     │ activity_level     │
                  │     └────────────────────┘
                  │
                  │     ┌────────────────────┐
                  ├────▶│ notifications       │
                  │     │────────────────────│
                  │     │ id (PK)            │
                  │     │ user_id (FK)       │
                  │     │ type (ENUM)        │
                  │     │ message            │
                  │     │ is_read            │
                  │     └────────────────────┘
                  │
                  │     ┌────────────────────┐
                  └────▶│ tier_votes          │
                        │────────────────────│
                        │ id (PK)            │
                        │ character_id (FK)  │
                        │ content_type(ENUM) │
                        │ user_id (FK)       │
                        │ voter_ip           │
                        │ tier (ENUM S~D)    │
                        └────────────────────┘


┌─────────────────┐     ┌─────────────────┐
│   reports        │     │ data_sync_logs   │
│─────────────────│     │─────────────────│
│ id (PK)         │     │ id (PK)         │
│ target_type     │     │ source          │
│ target_id       │     │ status          │
│ reporter_ip     │     │ records_updated │
│ reason          │     │ started_at      │
│ status          │     │ completed_at    │
└─────────────────┘     └─────────────────┘
```

---

## 3. 테이블 상세 설명

### 3.1 게임 데이터

| 테이블 | 설명 | 주요 컬럼 |
|--------|------|-----------|
| `characters` | 캐릭터 기본 정보 | name_ko/en/cn, class, phase_type, rarity, stats(JSONB) |
| `character_skills` | 캐릭터별 스킬 정보 | character_id(FK), skill_type, description |
| `weapons` | 무기 데이터 | type, rarity, stats(JSONB), character_id(전용 캐릭터) |
| `game_patches` | 게임 패치 버전 관리 | version(UQ), is_current(partial UQ) |

**`stats` JSONB 구조 (characters):**
```json
{
  "hp": 12500,
  "atk": 480,
  "def": 850,
  "crit_rate": 5.0,
  "crit_dmg": 120.0
}
```

### 3.2 조합 시스템

| 테이블 | 설명 | 주요 컬럼 |
|--------|------|-----------|
| `compositions` | 조합 메인 테이블 | title, description(마크다운), author, 투표 카운터, patch_version |
| `composition_slots` | 조합 내 캐릭터 배치 (1~5슬롯) | slot_order, character_id, weapon_id, role_note |
| `composition_tags` | 조합 콘텐츠 태그 (복수) | tag(ENUM: story/pvp/guild_raid 등) |
| `composition_alternatives` | 대체 캐릭터 | slot_order, character_id, note |

**비회원 작성 지원:**
- `author_user_id`가 NULL이면 `author_nickname` + `author_password_hash` 필수
- CHECK 제약 조건으로 데이터 무결성 보장
- 비밀번호는 `pgcrypto`의 `crypt()` 함수로 해시 저장

### 3.3 투표 시스템

| 테이블 | 설명 | 중복 방지 |
|--------|------|-----------|
| `composition_votes` | 조합 추천/비추천 | UNIQUE(composition_id, user_id) + partial UQ(composition_id, voter_ip) |
| `tier_votes` | 캐릭터 티어 투표 | UNIQUE(character_id, content_type, user_id) + partial UQ |
| `comment_votes` | 댓글 추천 | UNIQUE(comment_id, user_id) + partial UQ |

**투표 중복 방지 전략:**
- 회원: `user_id` 기반 UNIQUE 제약
- 비회원: `voter_ip` 기반 partial UNIQUE INDEX (user_id IS NULL일 때만 적용)
- 두 방식이 충돌하지 않도록 분리된 제약 조건 사용

### 3.4 댓글

| 테이블 | 설명 | 특이사항 |
|--------|------|----------|
| `comments` | 조합별 댓글 | parent_id로 대댓글(1단계) 지원, 비회원 작성 지원 |
| `reports` | 신고 | target_type/target_id로 조합/댓글 범용 신고 |

**대댓글 깊이 제한:**
- `fn_check_comment_depth` 트리거로 1단계만 허용
- parent의 parent가 존재하면 INSERT 거부

### 3.5 유저/알림

| 테이블 | 설명 | 주요 컬럼 |
|--------|------|-----------|
| `profiles` | 유저 프로필 (auth.users 확장) | badge_ids(UUID[]), total_compositions, activity_level |
| `badges` | 뱃지 정의 | condition_type, condition_value |
| `notifications` | 알림 | type, related_entity_type/id, is_read |

### 3.6 데이터 관리

| 테이블 | 설명 |
|--------|------|
| `data_sync_logs` | 크롤링 동기화 이력 (소스, 상태, 레코드 수, 에러) |

---

## 4. ENUM 타입 목록

| ENUM 이름 | 값 | 용도 |
|-----------|----|------|
| `character_class` | bulwark, sentinel, vanguard, support | 캐릭터 클래스 |
| `phase_type` | electric, hydro, corrosion, freeze, burn, physical | 위상 속성 |
| `rarity_type` | elite, standard | 레어리티 |
| `content_tag` | story, supply, simulation, pvp, guild_raid, event | 콘텐츠 태그 |
| `vote_type` | up, down | 투표 방향 |
| `tier_grade` | S, A, B, C, D | 티어 등급 |
| `report_target_type` | composition, comment | 신고 대상 |
| `report_status` | pending, resolved, dismissed | 신고 상태 |
| `notification_type` | comment, upvote, system | 알림 유형 |
| `entity_type` | composition, comment, character | 엔티티 타입 |
| `skill_type` | active, passive, ultimate, neural | 스킬 유형 |
| `sync_status` | running, success, failed | 동기화 상태 |
| `badge_condition_type` | total_compositions, total_upvotes_received, ... | 뱃지 달성 조건 |
| `activity_level` | newcomer, active, veteran, expert, legend | 활동 등급 |

---

## 5. RLS 정책 요약

### 5.1 정책 매트릭스

| 테이블 | SELECT | INSERT | UPDATE | DELETE |
|--------|--------|--------|--------|--------|
| characters | 모두 | service_role | service_role | service_role |
| weapons | 모두 | service_role | service_role | service_role |
| character_skills | 모두 | service_role | service_role | service_role |
| profiles | 모두 | 본인 | 본인 | - |
| badges | 모두 | service_role | service_role | service_role |
| compositions | 비숨김 + 본인 + 관리자 | 모두 | 본인 + 관리자 | 본인 + 관리자 |
| composition_slots | 모두 | 모두 | 조합 작성자 | 조합 작성자 |
| composition_tags | 모두 | 모두 | 조합 작성자 | 조합 작성자 |
| composition_alternatives | 모두 | 모두 | 조합 작성자 | 조합 작성자 |
| composition_votes | 모두 | 모두 | 본인 | 본인 |
| tier_votes | 모두 | 모두 | 본인 | 본인 |
| comments | 비숨김 + 본인 + 관리자 | 모두 | 본인 + 관리자 | 본인 + 관리자 |
| comment_votes | 모두 | 모두 | - | 본인 |
| reports | 관리자 | 모두 | 관리자 | - |
| notifications | 본인 | service_role + 본인 | 본인 | 본인 |
| game_patches | 모두 | service_role | service_role | service_role |
| data_sync_logs | 모두 | service_role | service_role | service_role |

### 5.2 비회원 접근

비회원(anonymous) 사용자의 경우:
- **조회**: `is_hidden = false`인 공개 데이터 모두 열람 가능
- **등록**: `author_nickname` + `author_password_hash`로 익명 등록 가능
- **투표**: `voter_ip` 기반으로 1회 투표 가능 (UNIQUE INDEX로 제한)
- **수정/삭제**: API 레벨에서 `fn_verify_guest_password()` 함수로 비밀번호 검증 후 처리

### 5.3 관리자 접근

Supabase `service_role` 키를 사용하는 서버 사이드 요청은 모든 RLS를 우회할 수 있습니다.
추가로, JWT claims에 `role = 'service_role'`이 포함된 요청에 대해 명시적 정책이 설정되어 있습니다.

---

## 6. 인덱스 전략

### 6.1 주요 인덱스 목록

| 테이블 | 인덱스 | 용도 |
|--------|--------|------|
| characters | `idx_characters_name_ko_trgm` (GIN) | 한글 이름 부분 문자열 검색 |
| characters | `idx_characters_class` | 클래스별 필터링 |
| characters | `idx_characters_phase` | 속성별 필터링 |
| compositions | `idx_compositions_created` (WHERE !hidden) | 최신순 정렬 |
| compositions | `idx_compositions_upvote` (WHERE !hidden) | 추천순 정렬 |
| compositions | `idx_compositions_view` (WHERE !hidden) | 조회순 정렬 |
| compositions | `idx_compositions_author` | 유저별 조합 조회 |
| composition_slots | `idx_comp_slots_character` | 특정 캐릭터 포함 조합 검색 |
| composition_tags | `idx_comp_tags_tag` | 콘텐츠별 조합 필터링 |
| composition_votes | `idx_comp_vote_ip` (partial UQ) | 비회원 중복 투표 방지 |
| tier_votes | `idx_tier_vote_ip` (partial UQ) | 비회원 중복 투표 방지 |
| comments | `idx_comments_composition` | 조합별 댓글 조회 |
| notifications | `idx_notifications_unread` | 안 읽은 알림 빠른 조회 |
| reports | `idx_reports_status` (WHERE pending) | 미처리 신고 관리 |
| weapons | `idx_weapons_name_ko_trgm` (GIN) | 무기 이름 검색 |

### 6.2 Partial Index 활용

대부분의 조합 관련 인덱스는 `WHERE is_hidden = false` 조건부 인덱스(Partial Index)로 생성되어 있습니다.
이는 숨김 처리된 조합을 인덱스에서 제외하여 인덱스 크기를 줄이고 조회 성능을 향상시킵니다.

### 6.3 Trigram 인덱스

`pg_trgm` 확장을 사용하여 한글 이름의 부분 문자열 검색을 지원합니다.
`LIKE '%검색어%'` 쿼리가 인덱스를 활용할 수 있습니다.

---

## 7. 투표 집계 최적화 전략

### 7.1 비정규화 카운터 패턴

투표 수를 매번 COUNT 쿼리로 집계하면 성능 문제가 발생할 수 있습니다.
따라서 **비정규화된 카운터 컬럼**을 사용하고 **트리거**로 자동 갱신합니다.

```
composition_votes (INSERT/UPDATE/DELETE)
    |
    v 트리거: fn_composition_vote_changed()
    |
    |---> compositions.upvote_count += 1 (또는 -= 1)
    +---> compositions.downvote_count += 1 (또는 -= 1)
```

**적용된 카운터:**

| 대상 테이블 | 카운터 컬럼 | 트리거 소스 |
|-------------|-------------|-------------|
| compositions | upvote_count, downvote_count | composition_votes |
| comments | upvote_count | comment_votes |
| profiles | total_compositions | compositions (INSERT/DELETE) |
| profiles | total_upvotes_received | composition_votes (up 타입) |

### 7.2 트리거 동작 방식

각 트리거는 INSERT, UPDATE, DELETE 세 가지 이벤트를 모두 처리합니다:

- **INSERT**: 카운터 +1
- **DELETE**: 카운터 -1 (GREATEST(0) 으로 음수 방지)
- **UPDATE**: 투표 타입 변경 시 (up->down) 기존 -1, 새 +1

모든 트리거 함수는 `SECURITY DEFINER`로 선언되어 RLS를 우회하고 안정적으로 카운터를 갱신합니다.

### 7.3 정합성 보장

카운터가 실제 투표 수와 불일치할 수 있는 극단적 상황에 대비하여,
주기적으로 다음 쿼리로 정합성을 검증할 수 있습니다:

```sql
-- 조합 추천 수 정합성 검증
SELECT c.id, c.upvote_count,
       (SELECT COUNT(*) FROM composition_votes v
        WHERE v.composition_id = c.id AND v.vote_type = 'up') AS actual_count
FROM compositions c
WHERE c.upvote_count != (
  SELECT COUNT(*) FROM composition_votes v
  WHERE v.composition_id = c.id AND v.vote_type = 'up'
);
```

---

## 8. Materialized View (통계 뷰)

### 8.1 캐릭터 사용률 통계 (`mv_character_usage_stats`)

콘텐츠 태그별로 각 캐릭터가 조합에 포함된 비율을 집계합니다.

| 컬럼 | 설명 |
|------|------|
| character_id | 캐릭터 ID |
| name_ko | 캐릭터 이름 |
| content_type | 콘텐츠 태그 |
| usage_count | 포함된 조합 수 |
| usage_rate_pct | 사용률 (%) |

### 8.2 캐릭터 시너지 통계 (`mv_character_synergy_stats`)

함께 자주 편성되는 캐릭터 쌍을 집계합니다.

| 컬럼 | 설명 |
|------|------|
| character_a_id, character_b_id | 캐릭터 쌍 |
| pair_count | 함께 등장한 조합 수 |
| pair_rate_pct | 동시 사용률 (%) |

- 중복 쌍 방지: `a.character_id < b.character_id` 조건으로 (A,B) 쌍만 기록
- 최소 2회 이상 함께 사용된 쌍만 포함

### 8.3 티어리스트 집계 (`mv_tier_list`)

캐릭터별, 콘텐츠별 투표 결과를 집계합니다.

| 컬럼 | 설명 |
|------|------|
| character_id | 캐릭터 ID |
| content_type | 콘텐츠 태그 |
| tier | 티어 등급 (S~D) |
| vote_count | 해당 티어 투표 수 |
| vote_pct | 해당 티어 투표 비율 (%) |

### 8.4 뷰 갱신 전략

```
fn_refresh_stats_views()
    |
    |---> REFRESH MATERIALIZED VIEW CONCURRENTLY mv_character_usage_stats
    |---> REFRESH MATERIALIZED VIEW CONCURRENTLY mv_character_synergy_stats
    +---> REFRESH MATERIALIZED VIEW CONCURRENTLY mv_tier_list
```

- **CONCURRENTLY**: 갱신 중에도 기존 데이터 조회 가능 (잠금 없음)
- **갱신 주기**: Supabase Edge Function 또는 pg_cron으로 15~30분 간격 실행 권장
- **UNIQUE INDEX** 필수: CONCURRENTLY 갱신에 필요

---

## 9. 알림 시스템

### 9.1 자동 알림 트리거

| 이벤트 | 알림 대상 | 조건 |
|--------|-----------|------|
| 댓글 작성 | 조합 작성자 | 작성자가 회원이고, 자기 댓글이 아닌 경우 |
| 추천 달성 | 조합 작성자 | 추천 수가 10의 배수일 때 (10, 20, 30, ...) |

### 9.2 알림 데이터 구조

```json
{
  "type": "comment",
  "related_entity_type": "composition",
  "related_entity_id": "comp-uuid",
  "message": "익명님이 \"스토리 연소덱\" 조합에 댓글을 남겼습니다."
}
```

---

## 10. 보안 고려사항

### 10.1 비회원 비밀번호

- `pgcrypto`의 `crypt(password, gen_salt('bf'))` 함수로 bcrypt 해싱
- `fn_verify_guest_password()` 함수로 서버 사이드 검증
- 평문 비밀번호는 절대 저장되지 않음

### 10.2 IP 기반 중복 방지

- `voter_ip` 컬럼은 `INET` 타입으로 IPv4/IPv6 모두 지원
- Partial UNIQUE INDEX로 효율적 중복 검사
- API 레벨에서 `request.headers['x-forwarded-for']` 활용

### 10.3 SQL Injection 방지

- Supabase 클라이언트 라이브러리의 매개변수화된 쿼리 사용
- RLS 정책으로 행 수준 접근 제어
- SECURITY DEFINER 함수는 최소한의 권한만 부여

---

## 11. Supabase Realtime 설정

다음 테이블의 변경사항이 Realtime으로 구독 가능합니다:

| 테이블 | 구독 대상 | 용도 |
|--------|-----------|------|
| compositions | upvote_count, downvote_count | 투표 수 실시간 반영 |
| comments | INSERT | 새 댓글 실시간 표시 |

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE compositions;
ALTER PUBLICATION supabase_realtime ADD TABLE comments;
```

---

## 12. 마이그레이션 파일 목록

| 파일 | 설명 |
|------|------|
| `00001_initial_schema.sql` | 전체 스키마 (ENUM, 테이블, 인덱스, RLS, 트리거, MV) |
| `seed.sql` | 초기 시드 데이터 (패치, 뱃지, 테스트 캐릭터/무기) |

---

## 13. 향후 마이그레이션 계획

- `00002_add_admin_roles.sql` - 관리자 역할 및 권한 세분화
- `00003_add_search_vectors.sql` - 풀텍스트 검색(tsvector) 추가
- `00004_add_patch_history.sql` - 패치별 캐릭터 변경 이력 추적
- `00005_add_user_preferences.sql` - 유저 설정 (알림 선호, 다크모드 등)
