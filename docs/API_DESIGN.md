# GF2 Comps - API 및 프론트엔드 설계 명세서

> SvelteKit 기반 소녀전선2 캐릭터 조합 공유 커뮤니티

---

## 1. API 설계 개요

### 1.1 RESTful API 설계 원칙

| 원칙 | 적용 방식 |
|------|-----------|
| 리소스 중심 URL | `/api/compositions`, `/api/characters` 등 명사형 |
| HTTP 메서드 의미 준수 | GET(조회), POST(생성), PUT(수정), DELETE(삭제) |
| 일관된 응답 구조 | 모든 응답은 `ApiResponse<T>` 래퍼 사용 |
| 상태 코드 준수 | 200(성공), 201(생성), 400(잘못된 요청), 401(미인증), 403(권한 없음), 404(없음), 429(요청 제한), 500(서버 오류) |
| 버전 없음 (v1 생략) | 단일 버전 운영, 향후 필요 시 `/api/v2/` 추가 |

### 1.2 SvelteKit Server Routes 구조

```
src/routes/
  api/
    compositions/
      +server.ts                      # GET(목록), POST(등록)
      [id]/
        +server.ts                    # GET(상세), PUT(수정), DELETE(삭제)
        vote/
          +server.ts                  # POST(투표), DELETE(취소), GET(내 투표)
        comments/
          +server.ts                  # GET(목록), POST(작성)
    comments/
      [id]/
        +server.ts                    # PUT(수정), DELETE(삭제)
        vote/
          +server.ts                  # POST(추천)
        report/
          +server.ts                  # POST(신고)
    characters/
      +server.ts                      # GET(목록)
      [id]/
        +server.ts                    # GET(상세)
        stats/
          +server.ts                  # GET(통계)
    weapons/
      +server.ts                      # GET(목록)
    tier-list/
      +server.ts                      # GET(조회)
      vote/
        +server.ts                    # POST(투표)
    auth/
      login/
        +server.ts                    # POST(로그인)
      logout/
        +server.ts                    # POST(로그아웃)
    users/
      me/
        +server.ts                    # GET(프로필), PUT(수정)
        compositions/
          +server.ts                  # GET(내 조합)
        notifications/
          +server.ts                  # GET(알림 목록)
    notifications/
      [id]/
        read/
          +server.ts                  # PUT(읽음 처리)
    admin/
      reports/
        +server.ts                    # GET(신고 목록)
        [id]/
          +server.ts                  # PUT(신고 처리)
      characters/
        [id]/
          +server.ts                  # PUT(캐릭터 보정)
      crawl/
        +server.ts                    # POST(수동 실행), GET(상태)
    og/
      compositions/
        [id]/
          +server.ts                  # GET(OG 이미지 생성)
```

### 1.3 인증/인가 미들웨어

SvelteKit의 `hooks.server.ts`에서 모든 요청에 대해 인증 상태를 확인한다.

```typescript
// src/hooks.server.ts
import { createServerClient } from '@supabase/ssr';
import type { Handle } from '@sveltejs/kit';

export const handle: Handle = async ({ event, resolve }) => {
  // Supabase 클라이언트 생성
  event.locals.supabase = createServerClient(
    PUBLIC_SUPABASE_URL,
    PUBLIC_SUPABASE_ANON_KEY,
    { cookies: event.cookies }
  );

  // 세션 확인
  const { data: { session } } = await event.locals.supabase.auth.getSession();
  event.locals.session = session;
  event.locals.user = session?.user ?? null;

  // 관리자 API 접근 제어
  if (event.url.pathname.startsWith('/api/admin')) {
    if (!session || !isAdmin(session.user.id)) {
      return new Response(JSON.stringify({
        success: false,
        error: { code: 'FORBIDDEN', message: '관리자 권한이 필요합니다.' }
      }), { status: 403 });
    }
  }

  return resolve(event);
};
```

**인증 수준 분류:**

| 수준 | 설명 | 해당 API |
|------|------|----------|
| PUBLIC | 인증 불필요 | 조합 목록/상세 조회, 캐릭터 조회, 티어리스트 조회 |
| GUEST_OR_AUTH | 비회원(IP) 또는 회원 | 조합 등록, 투표, 댓글 작성 |
| AUTH_REQUIRED | 로그인 필수 | 프로필 수정, 알림, 티어 투표 |
| ADMIN_ONLY | 관리자 전용 | 관리자 API 전체 |

**IP 추출 유틸리티:**

```typescript
// src/lib/server/utils/ip.ts
export function getClientIp(event: RequestEvent): string {
  return event.request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? event.request.headers.get('x-real-ip')
    ?? event.getClientAddress();
}
```

### 1.4 에러 처리 표준

**공통 응답 인터페이스:**

```typescript
// src/lib/types/api.ts

/** 성공 응답 */
interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

/** 에러 응답 */
interface ApiErrorResponse {
  success: false;
  error: {
    code: string;          // 머신 리더블 에러 코드
    message: string;       // 사람이 읽을 수 있는 한국어 메시지
    details?: Record<string, string[]>;  // 필드별 유효성 검증 에러
  };
}

type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
```

**에러 코드 목록:**

| 코드 | HTTP 상태 | 설명 |
|------|-----------|------|
| `VALIDATION_ERROR` | 400 | 요청 데이터 유효성 검증 실패 |
| `UNAUTHORIZED` | 401 | 인증 필요 |
| `FORBIDDEN` | 403 | 권한 없음 |
| `NOT_FOUND` | 404 | 리소스 없음 |
| `DUPLICATE_VOTE` | 409 | 이미 투표한 상태 |
| `RATE_LIMITED` | 429 | 요청 제한 초과 |
| `INTERNAL_ERROR` | 500 | 서버 내부 오류 |

**에러 응답 헬퍼:**

```typescript
// src/lib/server/utils/response.ts
import { json } from '@sveltejs/kit';

export function apiSuccess<T>(data: T, meta?: PaginationMeta) {
  return json({ success: true, data, ...(meta && { meta }) });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string[]>
) {
  return json({ success: false, error: { code, message, ...(details && { details }) } }, { status });
}

export function validationError(details: Record<string, string[]>) {
  return apiError(400, 'VALIDATION_ERROR', '입력값을 확인해주세요.', details);
}

export function notFound(resource: string) {
  return apiError(404, 'NOT_FOUND', `${resource}을(를) 찾을 수 없습니다.`);
}
```

### 1.5 페이지네이션 규약

**커서 기반 페이지네이션** (기본) 과 **오프셋 기반** 을 혼용한다.

```typescript
// 페이지네이션 메타 정보
interface PaginationMeta {
  total: number;          // 전체 항목 수
  page: number;           // 현재 페이지 (1부터 시작)
  per_page: number;       // 페이지당 항목 수 (기본 20, 최대 50)
  total_pages: number;    // 전체 페이지 수
  has_next: boolean;      // 다음 페이지 존재 여부
  has_prev: boolean;      // 이전 페이지 존재 여부
}
```

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 번호 |
| `per_page` | number | 20 | 페이지당 항목 수 (최대 50) |

---

## 2. 조합(Composition) API -- FR-01, FR-02, FR-03

### 2.1 타입 정의

```typescript
// src/lib/types/composition.ts

/** 게임 콘텐츠 타입 */
type ContentTag =
  | 'story'        // 스토리 전역
  | 'supply'       // 보급작전
  | 'simulation'   // 모의작전
  | 'pvp'          // PvP
  | 'guild_raid'   // 길드 레이드
  | 'event';       // 이벤트 콘텐츠

/** 캐릭터 클래스 */
type CharacterClass = 'bulwark' | 'sentinel' | 'vanguard' | 'support';

/** 위상 속성 */
type PhaseAttribute = 'electric' | 'hydro' | 'corrosion' | 'freeze' | 'burn' | 'physical';

/** 조합 슬롯 정보 */
interface CompositionSlot {
  slot_order: number;           // 슬롯 순서 (1~5)
  character_id: string;         // 캐릭터 UUID
  character: CharacterSummary;  // 캐릭터 요약 (응답 시 포함)
  weapon_id?: string;           // 추천 무기 UUID (선택)
  weapon?: WeaponSummary;       // 무기 요약 (응답 시 포함)
  note?: string;                // 운용법 메모 (최대 500자)
}

/** 대체 캐릭터 제안 */
interface AlternativeCharacter {
  original_character_id: string;
  alternative_character_id: string;
  alternative_character: CharacterSummary;
  reason?: string;              // 대체 사유 (최대 200자)
}

/** 조합 요약 (목록용) */
interface CompositionSummary {
  id: string;
  title: string;
  content_tags: ContentTag[];
  slots: CompositionSlotSummary[];   // 캐릭터 초상화 + 클래스/속성 아이콘만
  author: AuthorInfo;
  vote_up: number;
  vote_down: number;
  vote_score: number;               // vote_up - vote_down
  view_count: number;
  comment_count: number;
  created_at: string;               // ISO 8601
  updated_at: string;
}

/** 조합 상세 */
interface CompositionDetail extends CompositionSummary {
  description: string;              // 마크다운 본문
  slots: CompositionSlot[];         // 풀 슬롯 정보
  alternatives: AlternativeCharacter[];
  my_vote?: 'up' | 'down' | null;  // 로그인 시 내 투표 상태
}

/** 작성자 정보 */
interface AuthorInfo {
  type: 'member' | 'guest';
  user_id?: string;                 // 회원인 경우
  nickname: string;
  profile_image?: string;
  badge?: string;
}

/** 조합 슬롯 요약 (목록 카드용) */
interface CompositionSlotSummary {
  slot_order: number;
  character_id: string;
  character_name: string;
  character_portrait: string;      // 초상화 이미지 URL
  character_class: CharacterClass;
  character_attribute: PhaseAttribute;
}
```

### 2.2 POST /api/compositions -- 조합 등록

**요청:**

```typescript
interface CreateCompositionRequest {
  title: string;                    // 필수, 2~100자
  content_tags: ContentTag[];       // 필수, 1개 이상
  description: string;              // 필수, 10~5000자 (마크다운)
  slots: CreateSlotInput[];         // 필수, 4~5개
  alternatives?: CreateAlternativeInput[];  // 선택, 최대 10개

  // 비회원 전용 필드
  guest_nickname?: string;          // 비회원 시 필수, 2~20자
  guest_password?: string;          // 비회원 시 필수, 4~20자 (bcrypt 해싱 저장)
}

interface CreateSlotInput {
  slot_order: number;               // 1~5
  character_id: string;             // UUID
  weapon_id?: string;               // UUID (선택)
  note?: string;                    // 최대 500자
}

interface CreateAlternativeInput {
  original_character_id: string;
  alternative_character_id: string;
  reason?: string;                  // 최대 200자
}
```

**유효성 검증 규칙:**

| 항목 | 규칙 |
|------|------|
| `title` | 2~100자, 빈 문자열 불가 |
| `content_tags` | 1개 이상, 유효한 ContentTag 값만 |
| `description` | 10~5000자 |
| `slots` | 4~5개, `slot_order` 연속(1~4 또는 1~5) |
| `slots[].character_id` | 존재하는 캐릭터 ID, **중복 불가** |
| `guest_nickname` | 비회원 시 2~20자, 특수문자 제한 |
| `guest_password` | 비회원 시 4~20자 |
| Rate limit | 비회원: IP당 10분에 1회, 회원: 5분에 1회 |

**응답 (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "uuid-...",
    "title": "PvP 빙결 원소 컨트롤 조합",
    "content_tags": ["pvp"],
    "created_at": "2025-01-15T09:00:00Z"
  }
}
```

**SvelteKit 핸들러 구조:**

```typescript
// src/routes/api/compositions/+server.ts
import { apiSuccess, apiError, validationError } from '$lib/server/utils/response';
import { getClientIp } from '$lib/server/utils/ip';
import { validateCreateComposition } from '$lib/server/validators/composition';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
  const body = await event.request.json();
  const errors = validateCreateComposition(body);
  if (errors) return validationError(errors);

  const user = event.locals.user;
  const ip = getClientIp(event);

  // Rate limiting 체크
  const canCreate = await checkRateLimit(user?.id ?? ip, 'composition_create');
  if (!canCreate) {
    return apiError(429, 'RATE_LIMITED', '조합 등록은 잠시 후 다시 시도해주세요.');
  }

  // 비회원 시 닉네임/비밀번호 검증
  if (!user && (!body.guest_nickname || !body.guest_password)) {
    return validationError({
      guest_nickname: ['비회원은 닉네임이 필요합니다.'],
      guest_password: ['비회원은 비밀번호가 필요합니다.']
    });
  }

  const composition = await compositionService.create(body, user, ip);
  return apiSuccess(composition, undefined);
};
```

### 2.3 GET /api/compositions -- 조합 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 번호 |
| `per_page` | number | 20 | 페이지당 항목 수 (최대 50) |
| `sort` | string | `'score'` | 정렬: `score`(추천순), `latest`(최신순), `views`(조회순) |
| `content` | string | - | 콘텐츠 필터: `'pvp,raid'` (쉼표 구분, 복수 가능) |
| `character` | string | - | 캐릭터 포함 필터: `'uuid1,uuid2'` (AND 조건) |
| `class` | string | - | 클래스 필터: `'bulwark,sentinel'` |
| `attribute` | string | - | 속성 필터: `'freeze,burn'` |
| `search` | string | - | 검색어 (조합 제목, 캐릭터 이름) |

**필터링 상세 로직:**

```
content=pvp,guild_raid   →  content_tags && {'pvp','guild_raid'} != '{}'
character=uuid1,uuid2    →  슬롯에 uuid1 AND uuid2 모두 포함
class=bulwark            →  슬롯 캐릭터 중 bulwark 클래스 1명 이상
attribute=freeze          →  슬롯 캐릭터 중 freeze 속성 1명 이상
search=빙결              →  title ILIKE '%빙결%' OR 슬롯 캐릭터 이름 ILIKE '%빙결%'
```

**응답 (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-...",
      "title": "PvP 빙결 원소 컨트롤 조합",
      "content_tags": ["pvp"],
      "slots": [
        {
          "slot_order": 1,
          "character_id": "char-uuid-1",
          "character_name": "콜리나",
          "character_portrait": "https://xxx.supabase.co/storage/v1/portraits/collina.webp",
          "character_class": "sentinel",
          "character_attribute": "freeze"
        }
      ],
      "author": {
        "type": "member",
        "user_id": "user-uuid",
        "nickname": "닉네임",
        "profile_image": "https://...",
        "badge": "gold_contributor"
      },
      "vote_up": 42,
      "vote_down": 3,
      "vote_score": 39,
      "view_count": 1280,
      "comment_count": 7,
      "created_at": "2025-01-15T09:00:00Z",
      "updated_at": "2025-01-15T09:00:00Z"
    }
  ],
  "meta": {
    "total": 156,
    "page": 1,
    "per_page": 20,
    "total_pages": 8,
    "has_next": true,
    "has_prev": false
  }
}
```

### 2.4 GET /api/compositions/:id -- 조합 상세

조회 시 `view_count`를 1 증가시킨다 (같은 IP/유저는 일정 시간 내 중복 카운트 방지).

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "id": "uuid-...",
    "title": "PvP 빙결 원소 컨트롤 조합",
    "content_tags": ["pvp"],
    "description": "## 운용법\n1. 콜리나로 빙결 걸고...\n2. ...",
    "slots": [
      {
        "slot_order": 1,
        "character_id": "char-uuid-1",
        "character": {
          "id": "char-uuid-1",
          "name": "콜리나",
          "name_en": "Collina",
          "class": "sentinel",
          "attribute": "freeze",
          "rarity": "ssr",
          "portrait_url": "https://..."
        },
        "weapon_id": "weapon-uuid-1",
        "weapon": {
          "id": "weapon-uuid-1",
          "name": "빙결의 검",
          "type": "sword",
          "rarity": "ssr",
          "icon_url": "https://..."
        },
        "note": "1번 슬롯: 메인 딜러, 빙결 트리거 역할"
      }
    ],
    "alternatives": [
      {
        "original_character_id": "char-uuid-1",
        "alternative_character_id": "char-uuid-9",
        "alternative_character": {
          "id": "char-uuid-9",
          "name": "대체캐릭터",
          "portrait_url": "https://..."
        },
        "reason": "콜리나가 없으면 대체 가능"
      }
    ],
    "author": {
      "type": "member",
      "user_id": "user-uuid",
      "nickname": "닉네임",
      "profile_image": "https://..."
    },
    "vote_up": 42,
    "vote_down": 3,
    "vote_score": 39,
    "view_count": 1281,
    "comment_count": 7,
    "my_vote": "up",
    "created_at": "2025-01-15T09:00:00Z",
    "updated_at": "2025-01-15T09:00:00Z"
  }
}
```

### 2.5 PUT /api/compositions/:id -- 조합 수정

**권한 확인:**
- 회원: `author_user_id === 로그인 유저 ID` 여야 수정 가능
- 비회원: 요청 body에 `guest_password`를 포함해야 하며, 저장된 해시와 비교

**요청:**

```typescript
interface UpdateCompositionRequest {
  title?: string;
  content_tags?: ContentTag[];
  description?: string;
  slots?: CreateSlotInput[];
  alternatives?: CreateAlternativeInput[];
  guest_password?: string;          // 비회원 수정 시 필수
}
```

**응답 (200 OK):** `CompositionDetail` 반환

### 2.6 DELETE /api/compositions/:id -- 조합 삭제

**권한:** PUT과 동일한 소유자 검증

**요청 (비회원 시):**

```json
{ "guest_password": "1234" }
```

**응답 (200 OK):**

```json
{
  "success": true,
  "data": { "deleted": true }
}
```

---

## 3. 투표 API -- FR-04

### 3.1 타입 정의

```typescript
// src/lib/types/vote.ts

type VoteType = 'up' | 'down';

interface VoteRequest {
  vote_type: VoteType;
}

interface VoteResponse {
  vote_type: VoteType;
  composition_vote_up: number;
  composition_vote_down: number;
  composition_vote_score: number;
}

interface MyVoteResponse {
  voted: boolean;
  vote_type: VoteType | null;
}
```

### 3.2 POST /api/compositions/:id/vote -- 투표

**비회원/회원 분기 로직:**

```
요청 수신
  ├─ 로그인 유저인가?
  │   ├─ YES → user_id 기반으로 votes 테이블 조회
  │   │         ├─ 기존 투표 존재 + 같은 타입 → 409 DUPLICATE_VOTE
  │   │         ├─ 기존 투표 존재 + 다른 타입 → UPDATE (투표 변경)
  │   │         └─ 기존 투표 없음 → INSERT
  │   └─ NO  → IP 기반으로 votes 테이블 조회
  │             ├─ 기존 투표 존재 + 같은 타입 → 409 DUPLICATE_VOTE
  │             ├─ 기존 투표 존재 + 다른 타입 → UPDATE (투표 변경)
  │             └─ 기존 투표 없음 → INSERT
  └─ composition의 vote_up / vote_down 카운트 업데이트 (트리거 또는 서비스 레이어)
```

**요청:**

```json
{ "vote_type": "up" }
```

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "vote_type": "up",
    "composition_vote_up": 43,
    "composition_vote_down": 3,
    "composition_vote_score": 40
  }
}
```

### 3.3 DELETE /api/compositions/:id/vote -- 투표 취소

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "composition_vote_up": 42,
    "composition_vote_down": 3,
    "composition_vote_score": 39
  }
}
```

### 3.4 GET /api/compositions/:id/vote -- 내 투표 상태

로그인 유저는 `user_id`, 비회원은 IP로 조회한다.

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "voted": true,
    "vote_type": "up"
  }
}
```

### 3.5 Supabase Realtime 실시간 투표 수 반영

프론트엔드에서 Supabase Realtime을 구독하여, 다른 유저의 투표가 발생하면 즉시 UI에 반영한다.

```typescript
// src/lib/stores/realtimeVote.ts
import { supabase } from '$lib/supabaseClient';
import { writable } from 'svelte/store';

export function subscribeToVotes(compositionId: string) {
  const voteCounts = writable({ vote_up: 0, vote_down: 0, vote_score: 0 });

  const channel = supabase
    .channel(`composition-votes:${compositionId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'compositions',
        filter: `id=eq.${compositionId}`
      },
      (payload) => {
        const { vote_up, vote_down } = payload.new as any;
        voteCounts.set({
          vote_up,
          vote_down,
          vote_score: vote_up - vote_down
        });
      }
    )
    .subscribe();

  return { voteCounts, unsubscribe: () => supabase.removeChannel(channel) };
}
```

---

## 4. 댓글 API -- FR-05

### 4.1 타입 정의

```typescript
// src/lib/types/comment.ts

interface Comment {
  id: string;
  composition_id: string;
  parent_id: string | null;        // 대댓글인 경우 부모 댓글 ID
  author: AuthorInfo;
  content: string;
  like_count: number;
  is_reported: boolean;
  is_deleted: boolean;             // 소프트 삭제 (내용을 "삭제된 댓글입니다"로 표시)
  replies?: Comment[];             // 대댓글 목록 (1단계까지만)
  my_like?: boolean;               // 로그인 시 내가 추천했는지
  created_at: string;
  updated_at: string;
}

interface CreateCommentRequest {
  content: string;                  // 필수, 1~2000자
  parent_id?: string;               // 대댓글인 경우
  guest_nickname?: string;          // 비회원 시 필수
  guest_password?: string;          // 비회원 시 필수
}

interface UpdateCommentRequest {
  content: string;                  // 필수, 1~2000자
  guest_password?: string;          // 비회원 수정 시 필수
}
```

### 4.2 POST /api/compositions/:id/comments -- 댓글 작성

**유효성 검증:**

| 항목 | 규칙 |
|------|------|
| `content` | 1~2000자 |
| `parent_id` | 존재하는 댓글 ID + 해당 조합의 댓글이어야 함 |
| `parent_id` 대상 | 이미 대댓글인 댓글에는 대댓글 불가 (1단계 제한) |
| Rate limit | 비회원: IP당 1분에 1회, 회원: 30초에 1회 |

**비회원 댓글 처리 플로우:**

```
비회원 댓글 작성 요청
  → guest_nickname, guest_password 검증
  → guest_password를 bcrypt 해싱
  → comments 테이블에 저장:
      author_type = 'guest'
      guest_nickname = '익명유저'
      guest_password_hash = '$2b$...'
      author_ip = '1.2.3.4'
  → 수정/삭제 시 guest_password로 인증
```

**응답 (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "comment-uuid",
    "composition_id": "comp-uuid",
    "parent_id": null,
    "author": {
      "type": "guest",
      "nickname": "익명유저"
    },
    "content": "좋은 조합이네요! 저도 이 조합으로 클리어했습니다.",
    "like_count": 0,
    "is_reported": false,
    "is_deleted": false,
    "created_at": "2025-01-15T10:00:00Z",
    "updated_at": "2025-01-15T10:00:00Z"
  }
}
```

### 4.3 GET /api/compositions/:id/comments -- 댓글 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 |
| `per_page` | number | 20 | 페이지당 수 |
| `sort` | string | `'latest'` | `latest`(최신순), `likes`(추천순) |

**응답 구조 (대댓글 포함):**

```json
{
  "success": true,
  "data": [
    {
      "id": "comment-1",
      "parent_id": null,
      "author": { "type": "member", "nickname": "유저1" },
      "content": "좋은 조합입니다!",
      "like_count": 5,
      "replies": [
        {
          "id": "comment-2",
          "parent_id": "comment-1",
          "author": { "type": "guest", "nickname": "익명" },
          "content": "저도 동의합니다!",
          "like_count": 1,
          "replies": []
        }
      ]
    }
  ],
  "meta": { "total": 12, "page": 1, "per_page": 20, "total_pages": 1, "has_next": false, "has_prev": false }
}
```

대댓글은 부모 댓글의 `replies` 배열에 중첩되어 반환된다. 1단계까지만 허용하므로 대댓글의 `replies`는 항상 빈 배열이다.

### 4.4 PUT /api/comments/:id -- 댓글 수정

**권한:** 회원은 본인 댓글만, 비회원은 `guest_password` 검증

### 4.5 DELETE /api/comments/:id -- 댓글 삭제

소프트 삭제 처리: `is_deleted = true`, 내용은 "삭제된 댓글입니다"로 대체. 대댓글이 있는 부모 댓글을 삭제해도 대댓글은 유지된다.

### 4.6 POST /api/comments/:id/vote -- 댓글 추천

**요청:** body 없음 (추천만 가능, 비추천 없음)

**응답 (200 OK):**

```json
{
  "success": true,
  "data": { "like_count": 6 }
}
```

### 4.7 POST /api/comments/:id/report -- 댓글 신고

**요청:**

```typescript
interface ReportRequest {
  reason: 'spam' | 'abuse' | 'inappropriate' | 'other';
  detail?: string;                 // 최대 500자
}
```

**응답 (201 Created):**

```json
{
  "success": true,
  "data": { "reported": true }
}
```

---

## 5. 캐릭터/무기 API -- FR-06, FR-07

### 5.1 타입 정의

```typescript
// src/lib/types/character.ts

interface CharacterSummary {
  id: string;
  name: string;                     // 한국어 이름
  name_en: string;                  // 영어 이름
  class: CharacterClass;
  attribute: PhaseAttribute;
  rarity: 'ssr' | 'sr';
  portrait_url: string;             // 초상화 WebP URL
}

interface CharacterDetail extends CharacterSummary {
  name_cn: string;                  // 중국어 이름
  weapon_type: string;              // 무기 타입
  stats: CharacterStats;
  skills: CharacterSkill[];
  compatible_weapons: WeaponSummary[];
  lore?: string;                    // 배경 설명
  updated_at: string;               // 데이터 갱신일
}

interface CharacterStats {
  hp: number;
  attack: number;
  defense: number;
  [key: string]: number;            // 추가 스탯
}

interface CharacterSkill {
  name: string;
  description: string;
  type: string;                     // 액티브/패시브 등
  icon_url?: string;
}

/** 캐릭터 사용 통계 */
interface CharacterUsageStats {
  character_id: string;
  total_compositions: number;       // 이 캐릭터가 포함된 총 조합 수
  usage_rate: number;               // 전체 조합 대비 사용률 (0~1)
  usage_by_content: Record<ContentTag, number>;  // 콘텐츠별 사용 횟수
  synergies: SynergyEntry[];        // 함께 많이 쓰이는 캐릭터
  popular_weapons: PopularWeapon[]; // 인기 무기
}

interface SynergyEntry {
  character: CharacterSummary;
  co_occurrence: number;            // 함께 등장한 횟수
  co_occurrence_rate: number;       // 이 캐릭터 조합 중 함께 등장 비율
}

interface PopularWeapon {
  weapon: WeaponSummary;
  usage_count: number;
  usage_rate: number;
}

// src/lib/types/weapon.ts
interface WeaponSummary {
  id: string;
  name: string;
  type: string;
  rarity: 'ssr' | 'sr' | 'r';
  icon_url: string;
}

// src/lib/types/tier.ts
type TierGrade = 'S' | 'A' | 'B' | 'C' | 'D';

interface TierListEntry {
  character: CharacterSummary;
  tier: TierGrade;
  vote_count: number;               // 투표 참여 수
  tier_distribution: Record<TierGrade, number>;  // 등급별 투표 분포
  previous_tier?: TierGrade;        // 이전 시즌 티어 (변동 표시)
}

interface TierListResponse {
  content_type: ContentTag;
  entries: TierListEntry[];
  total_voters: number;
  last_updated: string;
}
```

### 5.2 GET /api/characters -- 캐릭터 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `class` | string | - | 클래스 필터: `'bulwark'` |
| `attribute` | string | - | 속성 필터: `'freeze'` |
| `rarity` | string | - | 레어리티: `'ssr'`, `'sr'` |
| `search` | string | - | 이름 검색 (한/영) |

**응답 (200 OK):**

```json
{
  "success": true,
  "data": [
    {
      "id": "char-uuid-1",
      "name": "콜리나",
      "name_en": "Collina",
      "class": "sentinel",
      "attribute": "freeze",
      "rarity": "ssr",
      "portrait_url": "https://..."
    }
  ]
}
```

캐릭터 목록은 수가 제한적이므로 (수십 명) 페이지네이션 없이 전체 반환한다.

### 5.3 GET /api/characters/:id -- 캐릭터 상세

**응답:** `CharacterDetail` 반환

### 5.4 GET /api/characters/:id/stats -- 캐릭터 사용 통계

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `content` | string | - | 콘텐츠 필터 (특정 콘텐츠 기준 통계) |
| `synergy_limit` | number | 5 | 시너지 캐릭터 표시 수 |

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "character_id": "char-uuid-1",
    "total_compositions": 45,
    "usage_rate": 0.29,
    "usage_by_content": {
      "pvp": 20,
      "guild_raid": 15,
      "story": 10
    },
    "synergies": [
      {
        "character": { "id": "char-uuid-2", "name": "크루크", "portrait_url": "..." },
        "co_occurrence": 30,
        "co_occurrence_rate": 0.67
      }
    ],
    "popular_weapons": [
      {
        "weapon": { "id": "weapon-uuid-1", "name": "빙결의 검", "icon_url": "..." },
        "usage_count": 38,
        "usage_rate": 0.84
      }
    ]
  }
}
```

### 5.5 GET /api/weapons -- 무기 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `type` | string | - | 무기 타입 필터 |
| `rarity` | string | - | 등급 필터 |
| `character_id` | string | - | 특정 캐릭터 호환 무기만 |

### 5.6 GET /api/tier-list -- 티어리스트 조회

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `content` | ContentTag | `'story'` | 콘텐츠 타입별 티어 |

**응답:** `TierListResponse` 반환

### 5.7 POST /api/tier-list/vote -- 티어 투표

**인증:** AUTH_REQUIRED (로그인 필수)

**요청:**

```typescript
interface TierVoteRequest {
  character_id: string;
  content_type: ContentTag;
  tier: TierGrade;
}
```

**응답 (200 OK):**

```json
{
  "success": true,
  "data": {
    "character_id": "char-uuid-1",
    "content_type": "pvp",
    "tier": "S",
    "updated_distribution": { "S": 45, "A": 30, "B": 15, "C": 8, "D": 2 }
  }
}
```

---

## 6. 유저/인증 API -- FR-08, FR-09, FR-10

### 6.1 타입 정의

```typescript
// src/lib/types/user.ts

type SocialProvider = 'google' | 'kakao' | 'discord';

interface UserProfile {
  id: string;
  nickname: string;
  email?: string;
  profile_image: string;            // 게임 캐릭터 아이콘 중 선택
  provider: SocialProvider;
  badge?: Badge;
  stats: UserStats;
  created_at: string;
}

interface UserStats {
  total_compositions: number;
  total_votes_received: number;
  total_comments: number;
}

type BadgeType =
  | 'newcomer'              // 신입: 첫 조합 등록
  | 'contributor'           // 기여자: 조합 5개 이상
  | 'gold_contributor'      // 골드 기여자: 조합 20개 이상
  | 'popular'               // 인기인: 추천 50개 이상 받음
  | 'guru';                 // 달인: 추천 200개 이상 받음

interface Badge {
  type: BadgeType;
  label: string;
  icon_url: string;
}

interface Notification {
  id: string;
  type: 'comment' | 'vote' | 'popular';
  message: string;
  related_composition_id?: string;
  related_comment_id?: string;
  is_read: boolean;
  created_at: string;
}
```

### 6.2 POST /api/auth/login -- 소셜 로그인

실제 OAuth 플로우는 Supabase Auth가 처리한다. 이 엔드포인트는 Supabase Auth의 세션을 SvelteKit 서버 쿠키에 동기화하는 역할이다.

```typescript
// 실제 로그인은 클라이언트에서 Supabase Auth를 직접 호출
// src/lib/auth.ts (클라이언트)
export async function signInWithProvider(provider: SocialProvider) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}/auth/callback`
    }
  });
  return { data, error };
}
```

**콜백 페이지:**

```typescript
// src/routes/auth/callback/+server.ts
export const GET: RequestHandler = async (event) => {
  const code = event.url.searchParams.get('code');
  if (code) {
    await event.locals.supabase.auth.exchangeCodeForSession(code);
  }
  throw redirect(303, '/');
};
```

### 6.3 POST /api/auth/logout -- 로그아웃

```typescript
export const POST: RequestHandler = async (event) => {
  await event.locals.supabase.auth.signOut();
  return apiSuccess({ logged_out: true });
};
```

### 6.4 GET /api/users/me -- 내 프로필

**인증:** AUTH_REQUIRED

**응답:** `UserProfile` 반환

### 6.5 PUT /api/users/me -- 프로필 수정

**요청:**

```typescript
interface UpdateProfileRequest {
  nickname?: string;               // 2~20자
  profile_image?: string;          // 캐릭터 아이콘 ID
}
```

### 6.6 GET /api/users/me/compositions -- 내 조합 목록

**쿼리 파라미터:** `page`, `per_page`

**응답:** `CompositionSummary[]` + `PaginationMeta`

### 6.7 GET /api/users/me/notifications -- 알림 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 |
| `per_page` | number | 20 | 페이지당 수 |
| `unread_only` | boolean | false | 읽지 않은 알림만 |

**응답:** `Notification[]` + `PaginationMeta` + `unread_count: number`

### 6.8 PUT /api/notifications/:id/read -- 알림 읽음 처리

**응답 (200 OK):**

```json
{
  "success": true,
  "data": { "is_read": true }
}
```

---

## 7. 관리자 API

모든 관리자 API는 ADMIN_ONLY 인증 수준이 필요하다.

### 7.1 GET /api/admin/reports -- 신고 목록

**쿼리 파라미터:**

| 파라미터 | 타입 | 기본값 | 설명 |
|----------|------|--------|------|
| `page` | number | 1 | 페이지 |
| `per_page` | number | 20 | 페이지당 수 |
| `status` | string | `'pending'` | `pending`, `resolved`, `dismissed` |
| `type` | string | - | `composition`, `comment` |

**응답:**

```json
{
  "success": true,
  "data": [
    {
      "id": "report-uuid",
      "type": "comment",
      "target_id": "comment-uuid",
      "target_preview": "욕설이 포함된 댓글 내용 미리보기...",
      "reason": "abuse",
      "detail": "욕설 사용",
      "reporter_ip": "1.2.3.xxx",
      "status": "pending",
      "created_at": "2025-01-15T10:00:00Z"
    }
  ],
  "meta": { "total": 5, "page": 1, "per_page": 20, "total_pages": 1, "has_next": false, "has_prev": false }
}
```

### 7.2 PUT /api/admin/reports/:id -- 신고 처리

**요청:**

```typescript
interface HandleReportRequest {
  action: 'resolve_delete' | 'resolve_hide' | 'dismiss';
  admin_note?: string;
}
```

- `resolve_delete`: 대상 삭제 처리 + 신고 해결
- `resolve_hide`: 대상 숨김 처리 + 신고 해결
- `dismiss`: 신고 기각

### 7.3 PUT /api/admin/characters/:id -- 캐릭터 데이터 보정

**요청:** `CharacterDetail`의 필드 중 수정할 부분만 partial로 전달

```typescript
interface UpdateCharacterRequest {
  name?: string;
  name_en?: string;
  name_cn?: string;
  class?: CharacterClass;
  attribute?: PhaseAttribute;
  rarity?: 'ssr' | 'sr';
  stats?: Partial<CharacterStats>;
  portrait_url?: string;
}
```

### 7.4 POST /api/admin/crawl -- 크롤링 수동 실행

**요청:**

```json
{ "source": "gf2_mcc_wiki", "target": "all" }
```

| target | 설명 |
|--------|------|
| `all` | 전체 캐릭터 + 무기 |
| `characters` | 캐릭터만 |
| `weapons` | 무기만 |

**응답 (202 Accepted):**

```json
{
  "success": true,
  "data": {
    "job_id": "crawl-job-uuid",
    "status": "started",
    "started_at": "2025-01-15T12:00:00Z"
  }
}
```

### 7.5 GET /api/admin/crawl/status -- 크롤링 상태

**응답:**

```json
{
  "success": true,
  "data": {
    "last_crawl": {
      "job_id": "crawl-job-uuid",
      "status": "completed",
      "source": "gf2_mcc_wiki",
      "target": "all",
      "started_at": "2025-01-15T12:00:00Z",
      "completed_at": "2025-01-15T12:02:30Z",
      "result": {
        "characters_updated": 42,
        "characters_added": 2,
        "weapons_updated": 58,
        "weapons_added": 5,
        "errors": []
      }
    },
    "scheduled_next": "2025-01-16T00:00:00Z"
  }
}
```

---

## 8. 드래그 & 드롭 조합 등록 UX 설계

### 8.1 DnD 라이브러리 선택

**svelte-dnd-action** 채택

| 후보 | 장점 | 단점 | 판정 |
|------|------|------|------|
| **svelte-dnd-action** | Svelte 네이티브, 터치 지원 내장, 액티브 유지보수, 애니메이션 내장 | Svelte 5 runes 모드 부분 호환 | **채택** |
| @neodrag/svelte | 가볍고 빠름 | 리스트 정렬 기능 부재, 순수 드래그만 지원 | 부적합 |
| sortablejs + svelte 래퍼 | 풍부한 기능 | 번들 크기 큼, Svelte 통합 불안정 | 보류 |

**채택 근거:**
1. Svelte 전용 라이브러리로 `use:dndzone` 디렉티브 방식의 선언적 API 제공
2. 터치 디바이스 드래그를 기본 지원하여 모바일 UX 별도 구현 불필요
3. 드래그 시 flip 애니메이션이 내장되어 부드러운 UX 제공
4. 드래그 가능 영역(zone) 간 아이템 이동을 자연스럽게 지원 (캐릭터 목록 -> 슬롯)

### 8.2 데스크톱 UX 플로우

```
+============================================================================+
|  GF2 Comps                    [홈] [조합] [캐릭터] [티어]        [로그인]    |
+============================================================================+
|                                                                            |
|  < 새 조합 등록                                                      1/3   |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  [STEP 1: 기본 정보]  [STEP 2: 캐릭터 선택]  [STEP 3: 상세 설명]          |
|  ==================                                                        |
|                                                                            |
|  조합 이름 *                                                               |
|  +--------------------------------------------------------------------+   |
|  | PvP 빙결 원소 컨트롤 조합                                          |   |
|  +--------------------------------------------------------------------+   |
|                                                                            |
|  대상 콘텐츠 * (복수 선택 가능)                                            |
|  [x] 스토리  [ ] 보급작전  [ ] 모의작전  [x] PvP  [ ] 길드레이드  [ ] 이벤트|
|                                                                            |
|                                          [다음: 캐릭터 선택 ->]            |
+============================================================================+
```

```
+============================================================================+
|  STEP 2: 캐릭터 선택 (드래그 & 드롭)                                      |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  +--- 캐릭터 목록 (좌측) ---+    +--- 조합 슬롯 (우측) ----------------+   |
|  |                           |    |                                     |   |
|  | 필터:                     |    |  [SLOT 1]  [SLOT 2]  [SLOT 3]      |   |
|  | 클래스: [전체v]           |    |  +------+  +------+  +------+      |   |
|  | 속성:   [전체v]           |    |  |      |  |콜리나|  |      |      |   |
|  | 등급:   [전체v]           |    |  | 비어 |  |  ★   |  | 비어 |      |   |
|  | 검색: [________]          |    |  | 있음 |  |freeze|  | 있음 |      |   |
|  |                           |    |  +------+  +------+  +------+      |   |
|  | +----+ +----+ +----+     |    |                                     |   |
|  | |캐릭| |캐릭| |캐릭|     |    |      [SLOT 4]  [SLOT 5]            |   |
|  | | A  | | B  | | C  |     |    |      +------+  +------+            |   |
|  | |sentinel freeze  |      |    |      |      |  |      |            |   |
|  | +----+ +----+ +----+     |    |      | 비어 |  | 비어 |            |   |
|  |                           |    |      | 있음 |  | (옵션)|            |   |
|  | +----+ +----+ +----+     |    |      +------+  +------+            |   |
|  | |캐릭| |캐릭| |캐릭|     |    |                                     |   |
|  | | D  | | E  | | F  |     |    |  ** 슬롯을 클릭하면 상세 설정 **    |   |
|  | |support burn    |       |    |                                     |   |
|  | +----+ +----+ +----+     |    |  +--- 슬롯 상세 (SLOT 2) --------+ |   |
|  |                           |    |  | 캐릭터: 콜리나 (Sentinel)     | |   |
|  |  ... 스크롤 ...           |    |  | 추천 무기: [빙결의 검     v]  | |   |
|  +---------------------------+    |  | 운용법:                       | |   |
|                                   |  | +---------------------------+ | |   |
|  드래그하여 우측 슬롯에            |  | | 메인 딜러, 빙결 시작자    | | |   |
|  배치하세요                        |  | +---------------------------+ | |   |
|                                   |  +-------------------------------+ |   |
|                                   +-------------------------------------+  |
|                                                                            |
|              [<- 이전]                        [다음: 상세 설명 ->]         |
+============================================================================+
```

```
+============================================================================+
|  STEP 3: 상세 설명                                                         |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  조합 설명 * (마크다운 지원)                                               |
|  +--------------------------------------------------------------------+   |
|  | ## 운용법                                                          |   |
|  | 1. 콜리나로 빙결 상태이상을 걸어준다                                |   |
|  | 2. 크루크로 속성 디버프 적용 후 폭발 피해                          |   |
|  | ...                                                                |   |
|  +--------------------------------------------------------------------+   |
|                                                                            |
|  대체 캐릭터 (선택)                                                        |
|  +------------------------------------------------------------------+     |
|  | 콜리나 -> [대체 캐릭터 선택v]  사유: [SSR 없을 때 SR 대체]        |     |
|  | [+ 대체 캐릭터 추가]                                              |     |
|  +------------------------------------------------------------------+     |
|                                                                            |
|  ----- 비회원 정보 (로그인하지 않은 경우) -----                            |
|  닉네임 *: [__________]   비밀번호 *: [__________]                         |
|  (수정/삭제 시 필요합니다)                                                 |
|                                                                            |
|                                                                            |
|  +--- 미리보기 ---------------------------------------------------+       |
|  | [콜리나] [크루크] [캐릭C] [캐릭D]   PvP | 추천 0 | 조회 0      |       |
|  +----------------------------------------------------------------+       |
|                                                                            |
|              [<- 이전]                                [등록하기]           |
+============================================================================+
```

### 8.3 모바일 UX 플로우 (터치 대응)

모바일에서는 드래그&드롭 대신 **탭 선택 방식**을 병행한다.

```
+================================+
| GF2 Comps          [=] [로그인] |
+================================+
|                                |
| 새 조합 등록            1/3    |
| ------------------------------ |
|                                |
| [STEP 1] [STEP 2] [STEP 3]    |
|  ========                      |
|                                |
| 조합 이름 *                    |
| +----------------------------+ |
| | PvP 빙결 조합              | |
| +----------------------------+ |
|                                |
| 대상 콘텐츠 *                  |
| [x]스토리  [ ]보급  [x]PvP    |
| [ ]모의    [ ]레이드 [ ]이벤트 |
|                                |
|         [다음 ->]              |
+================================+
```

```
+================================+
| STEP 2: 캐릭터 선택            |
| ------------------------------ |
|                                |
| -- 조합 슬롯 --                |
| +----+ +----+ +----+          |
| | S1 | |콜리| | S3 |          |
| |    | | 나 | |    |          |
| +----+ +----+ +----+          |
|      +----+ +----+            |
|      | S4 | | S5 |            |
|      |    | |(옵)|            |
|      +----+ +----+            |
|                                |
| -- 캐릭터 목록 --              |
| 필터: [클래스v] [속성v]        |
| 검색: [______________]         |
|                                |
| +----+ +----+ +----+ +----+  |
| |캐릭| |캐릭| |캐릭| |캐릭|  |
| | A  | | B  | | C  | | D  |  |
| +----+ +----+ +----+ +----+  |
| +----+ +----+ +----+ +----+  |
| |캐릭| |캐릭| |캐릭| |캐릭|  |
| | E  | | F  | | G  | | H  |  |
| +----+ +----+ +----+ +----+  |
|                                |
| * 캐릭터를 탭하면 빈 슬롯에   |
|   자동 배치됩니다              |
| * 슬롯을 길게 누르면 제거      |
| * 슬롯을 탭하면 상세 설정      |
|                                |
| [<- 이전]       [다음 ->]      |
+================================+
```

**모바일 인터랙션 규칙:**

| 동작 | 데스크톱 | 모바일 |
|------|----------|--------|
| 캐릭터 배치 | 드래그 & 드롭 | 탭 -> 빈 슬롯에 자동 배치 |
| 캐릭터 제거 | 슬롯에서 드래그 아웃 또는 X 버튼 | 슬롯 길게 누르기 -> 제거 |
| 슬롯 순서 변경 | 드래그 & 드롭 | 슬롯 길게 누르기 -> 드래그 |
| 상세 설정 | 슬롯 클릭 | 슬롯 탭 |
| 캐릭터 검색 | 사이드 패널 내 검색 | 상단 검색바 |

### 8.4 상태 관리 (Svelte Store)

```typescript
// src/lib/stores/compositionBuilder.ts
import { writable, derived } from 'svelte/store';
import type { ContentTag, CreateSlotInput, CreateAlternativeInput } from '$lib/types';

/** 빌더 스텝 */
export type BuilderStep = 1 | 2 | 3;

/** 슬롯 상태 (UI 표현용) */
interface SlotState {
  slot_order: number;
  character_id: string | null;
  character?: CharacterSummary;
  weapon_id: string | null;
  weapon?: WeaponSummary;
  note: string;
}

/** 빌더 전체 상태 */
interface BuilderState {
  step: BuilderStep;
  title: string;
  content_tags: ContentTag[];
  slots: SlotState[];
  description: string;
  alternatives: CreateAlternativeInput[];
  guest_nickname: string;
  guest_password: string;
  selectedSlotIndex: number | null;   // 현재 상세 설정 중인 슬롯
}

const initialState: BuilderState = {
  step: 1,
  title: '',
  content_tags: [],
  slots: [
    { slot_order: 1, character_id: null, weapon_id: null, note: '' },
    { slot_order: 2, character_id: null, weapon_id: null, note: '' },
    { slot_order: 3, character_id: null, weapon_id: null, note: '' },
    { slot_order: 4, character_id: null, weapon_id: null, note: '' },
    { slot_order: 5, character_id: null, weapon_id: null, note: '' },
  ],
  description: '',
  alternatives: [],
  guest_nickname: '',
  guest_password: '',
  selectedSlotIndex: null,
};

function createBuilderStore() {
  const { subscribe, set, update } = writable<BuilderState>(initialState);

  return {
    subscribe,
    reset: () => set(initialState),

    setStep: (step: BuilderStep) =>
      update(s => ({ ...s, step })),

    setTitle: (title: string) =>
      update(s => ({ ...s, title })),

    toggleContentTag: (tag: ContentTag) =>
      update(s => ({
        ...s,
        content_tags: s.content_tags.includes(tag)
          ? s.content_tags.filter(t => t !== tag)
          : [...s.content_tags, tag]
      })),

    /** 캐릭터를 슬롯에 배치 */
    assignCharacter: (slotIndex: number, character: CharacterSummary) =>
      update(s => {
        const slots = [...s.slots];
        slots[slotIndex] = {
          ...slots[slotIndex],
          character_id: character.id,
          character,
        };
        return { ...s, slots };
      }),

    /** 캐릭터를 슬롯에서 제거 */
    removeCharacter: (slotIndex: number) =>
      update(s => {
        const slots = [...s.slots];
        slots[slotIndex] = {
          ...slots[slotIndex],
          character_id: null,
          character: undefined,
          weapon_id: null,
          weapon: undefined,
          note: '',
        };
        return { ...s, slots };
      }),

    /** 무기 설정 */
    setWeapon: (slotIndex: number, weapon: WeaponSummary | null) =>
      update(s => {
        const slots = [...s.slots];
        slots[slotIndex] = {
          ...slots[slotIndex],
          weapon_id: weapon?.id ?? null,
          weapon: weapon ?? undefined,
        };
        return { ...s, slots };
      }),

    /** 운용법 메모 설정 */
    setNote: (slotIndex: number, note: string) =>
      update(s => {
        const slots = [...s.slots];
        slots[slotIndex] = { ...slots[slotIndex], note };
        return { ...s, slots };
      }),

    selectSlot: (index: number | null) =>
      update(s => ({ ...s, selectedSlotIndex: index })),

    setDescription: (description: string) =>
      update(s => ({ ...s, description })),

    addAlternative: (alt: CreateAlternativeInput) =>
      update(s => ({ ...s, alternatives: [...s.alternatives, alt] })),

    removeAlternative: (index: number) =>
      update(s => ({
        ...s,
        alternatives: s.alternatives.filter((_, i) => i !== index)
      })),
  };
}

export const builderStore = createBuilderStore();

/** 유효성 파생 스토어 */
export const builderValidation = derived(builderStore, ($builder) => {
  const errors: Record<string, string> = {};

  // Step 1 검증
  if ($builder.title.length < 2 || $builder.title.length > 100) {
    errors.title = '조합 이름은 2~100자로 입력해주세요.';
  }
  if ($builder.content_tags.length === 0) {
    errors.content_tags = '대상 콘텐츠를 1개 이상 선택해주세요.';
  }

  // Step 2 검증
  const filledSlots = $builder.slots.filter(s => s.character_id !== null);
  if (filledSlots.length < 4) {
    errors.slots = `캐릭터를 최소 4명 배치해주세요. (현재 ${filledSlots.length}명)`;
  }

  const characterIds = filledSlots.map(s => s.character_id);
  const hasDuplicate = new Set(characterIds).size !== characterIds.length;
  if (hasDuplicate) {
    errors.slots_duplicate = '같은 캐릭터를 중복 배치할 수 없습니다.';
  }

  // Step 3 검증
  if ($builder.description.length < 10 || $builder.description.length > 5000) {
    errors.description = '조합 설명은 10~5000자로 입력해주세요.';
  }

  const isStep1Valid = !errors.title && !errors.content_tags;
  const isStep2Valid = !errors.slots && !errors.slots_duplicate;
  const isStep3Valid = !errors.description;
  const isValid = isStep1Valid && isStep2Valid && isStep3Valid;

  return { errors, isStep1Valid, isStep2Valid, isStep3Valid, isValid };
});
```

### 8.5 유효성 검증 요약

| 검증 항목 | 규칙 | 시점 |
|-----------|------|------|
| 조합 이름 | 2~100자 | Step 1 -> Step 2 이동 시 |
| 콘텐츠 태그 | 1개 이상 선택 | Step 1 -> Step 2 이동 시 |
| 캐릭터 슬롯 | 최소 4명, 최대 5명 | Step 2 -> Step 3 이동 시 |
| 캐릭터 중복 | 동일 캐릭터 중복 불가 | 슬롯 배치 시 즉시 |
| 운용법 메모 | 최대 500자 | 입력 시 실시간 |
| 조합 설명 | 10~5000자 | 등록 버튼 클릭 시 |
| 비회원 정보 | 닉네임 2~20자, 비밀번호 4~20자 | 등록 버튼 클릭 시 |

---

## 9. 주요 페이지 와이어프레임

### 9.1 메인 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]    [로그인] [다크/라이트]|
+============================================================================+
|                                                                            |
|  +----- 히어로 영역 --------------------------------------------------+   |
|  |                                                                     |   |
|  |   소녀전선2: 망명                                                   |   |
|  |   최적의 조합을 공유하고 발견하세요                                 |   |
|  |                                                                     |   |
|  |   [조합 등록하기]        [조합 둘러보기]                             |   |
|  |                                                                     |   |
|  +---------------------------------------------------------------------+   |
|                                                                            |
|  --- 인기 조합 (추천순 TOP 6) -----------------------------------------    |
|                                                                            |
|  +----------+ +----------+ +----------+                                    |
|  | [캐릭5명] | | [캐릭5명] | | [캐릭5명] |                                    |
|  | PvP 빙결  | | 레이드    | | 스토리    |                                    |
|  | 컨트롤 조합| | 화력 조합 | | 올클리어  |                                    |
|  | UP 42 DN 3| | UP 38 DN 1| | UP 35 DN 2|                                    |
|  | 조회 1.2K | | 조회 980  | | 조회 870  |                                    |
|  +----------+ +----------+ +----------+                                    |
|  +----------+ +----------+ +----------+                                    |
|  | [캐릭5명] | | [캐릭5명] | | [캐릭5명] |                                    |
|  | ...       | | ...       | | ...       |                                    |
|  +----------+ +----------+ +----------+                                    |
|                                                                            |
|  --- 최신 조합 --------------------------------------------------------    |
|                                                                            |
|  +----------+ +----------+ +----------+                                    |
|  | [캐릭5명] | | [캐릭5명] | | [캐릭5명] |                                    |
|  | 새 조합 1 | | 새 조합 2 | | 새 조합 3 |                                    |
|  | 3분 전    | | 15분 전   | | 1시간 전  |                                    |
|  +----------+ +----------+ +----------+                                    |
|                                     [더보기 ->]                            |
|                                                                            |
|  --- 티어리스트 요약 --------------------------------------------------    |
|                                                                            |
|  콘텐츠: [PvP v]                                                           |
|                                                                            |
|  S티어  [초상화] [초상화] [초상화] [초상화]                                |
|  A티어  [초상화] [초상화] [초상화] [초상화] [초상화] [초상화]              |
|  B티어  [초상화] [초상화] [초상화]                                         |
|                                     [전체 티어리스트 보기 ->]              |
|                                                                            |
|  --- 사이트 통계 ------------------------------------------------------    |
|  | 등록된 조합: 156개 | 캐릭터: 42명 | 누적 투표: 3,482회 |               |
|                                                                            |
+============================================================================+
|  Footer: GF2 Comps | GitHub | 문의 | 게임 데이터 출처: gf2.mcc.wiki       |
+============================================================================+
```

### 9.2 조합 목록 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]         [로그인]       |
+============================================================================+
|                                                                            |
|  조합 목록                                       [+ 새 조합 등록]          |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  +--- 필터 사이드바 ---+  +--- 조합 카드 그리드 ----------------------+    |
|  |                      |  |                                          |    |
|  | 검색                 |  |  정렬: [추천순v]  [최신순] [조회순]      |    |
|  | [______________]     |  |                                          |    |
|  |                      |  |  +----------+  +----------+              |    |
|  | 콘텐츠               |  |  | [A][B][C]|  | [D][E][F]|              |    |
|  | [ ] 전체             |  |  | [D][E]   |  | [G][H]   |              |    |
|  | [x] PvP              |  |  | PvP 빙결 |  | 레이드   |              |    |
|  | [ ] 스토리           |  |  | 컨트롤   |  | 화력조합  |              |    |
|  | [ ] 길드 레이드      |  |  | UP42 DN3 |  | UP38 DN1 |              |    |
|  | [ ] 보급작전         |  |  | 조회1.2K |  | 조회 980 |              |    |
|  | [ ] 모의작전         |  |  | 댓글 7   |  | 댓글 3   |              |    |
|  | [ ] 이벤트           |  |  | by 닉네임|  | by 유저2 |              |    |
|  |                      |  |  +----------+  +----------+              |    |
|  | 캐릭터 포함          |  |                                          |    |
|  | [캐릭터 검색___]     |  |  +----------+  +----------+              |    |
|  | [x] 콜리나           |  |  | [G][H][I]|  | [J][K][L]|              |    |
|  | [ ] 크루크           |  |  | [J][K]   |  | [M][N]   |              |    |
|  |                      |  |  | 스토리   |  | 모의작전  |              |    |
|  | 클래스               |  |  | 올클리어 |  | 빠른공략  |              |    |
|  | [ ] Bulwark          |  |  | UP35 DN2 |  | UP28 DN0 |              |    |
|  | [x] Sentinel         |  |  | 조회 870 |  | 조회 650 |              |    |
|  | [ ] Vanguard         |  |  +----------+  +----------+              |    |
|  | [ ] Support          |  |                                          |    |
|  |                      |  |           ... 더 많은 카드 ...           |    |
|  | 속성                 |  |                                          |    |
|  | [ ] 전도             |  |  +--------------------------------------+|    |
|  | [x] 빙결             |  |  |  < 1  2  3  [4]  5  6  7  8 >       ||    |
|  | [ ] 탁류             |  |  +--------------------------------------+|    |
|  | [ ] 산성             |  |                                          |    |
|  | [ ] 연소             |  +------------------------------------------+    |
|  | [ ] 물리             |                                                  |
|  |                      |                                                  |
|  | [필터 초기화]        |                                                  |
|  +----------------------+                                                  |
+============================================================================+
```

### 9.3 조합 상세 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]         [로그인]       |
+============================================================================+
|                                                                            |
|  < 조합 목록으로                                                           |
|                                                                            |
|  PvP 빙결 원소 컨트롤 조합                                                |
|  태그: [PvP]  |  by 닉네임  |  2025.01.15  |  조회 1,281                   |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  +--- 캐릭터 슬롯 ------------------------------------------------+      |
|  |                                                                   |      |
|  |  +--------+  +--------+  +--------+  +--------+  +--------+     |      |
|  |  | [초상] |  | [초상] |  | [초상] |  | [초상] |  | (비어  |     |      |
|  |  | 콜리나 |  | 크루크 |  | 캐릭C  |  | 캐릭D  |  |  있음) |     |      |
|  |  |Sentinel|  |Vanguard|  |Bulwark |  |Support |  |        |     |      |
|  |  | 빙결   |  | 전도   |  | 물리   |  | 탁류   |  |        |     |      |
|  |  +--------+  +--------+  +--------+  +--------+  +--------+     |      |
|  |                                                                   |      |
|  |  슬롯 1: 콜리나                                                   |      |
|  |  무기: 빙결의 검 (SSR)                                            |      |
|  |  운용: 메인 딜러, 빙결 트리거 역할. 스킬 1 선사용 후 궁극기.      |      |
|  |  ----------------------------------------------------------       |      |
|  |  슬롯 2: 크루크                                                   |      |
|  |  무기: 전도 라이플 (SR)                                            |      |
|  |  운용: 서브 딜러, 속성 디버프 담당.                                |      |
|  |  ...                                                              |      |
|  +-------------------------------------------------------------------+      |
|                                                                            |
|  +--- 투표 영역 --------------------------------------------------+       |
|  |                                                                  |       |
|  |   [  추천 42  ]        [  비추천 3  ]       점수: +39           |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  +--- 조합 설명 --------------------------------------------------+       |
|  |                                                                  |       |
|  |  ## 운용법                                                       |       |
|  |  1. 콜리나로 빙결 상태이상을 걸어준다                             |       |
|  |  2. 크루크로 속성 디버프 적용 후 폭발 피해                       |       |
|  |  3. ...                                                          |       |
|  |                                                                  |       |
|  |  ## 주의사항                                                     |       |
|  |  - 빙결 내성이 높은 보스에는 비추천                               |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  +--- 대체 캐릭터 ------------------------------------------------+       |
|  |  콜리나 -> [대체캐릭] "콜리나가 없으면 대체 가능"                |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  +--- 댓글 (7개) -------------------------------------------------+       |
|  |                                                                  |       |
|  |  정렬: [최신순v] [추천순]                                        |       |
|  |                                                                  |       |
|  |  +----------------------------------------------------------+   |       |
|  |  | 유저1 (회원)                     2025.01.15  추천 5       |   |       |
|  |  | 좋은 조합이네요! 클리어했습니다.              [추천] [신고]|   |       |
|  |  |                                              [답글 달기]  |   |       |
|  |  |  +------------------------------------------------------+|   |       |
|  |  |  | 익명 (비회원)                  2025.01.15  추천 1      ||   |       |
|  |  |  | 저도 동의합니다!                           [추천]     ||   |       |
|  |  |  +------------------------------------------------------+|   |       |
|  |  +----------------------------------------------------------+   |       |
|  |                                                                  |       |
|  |  +----------------------------------------------------------+   |       |
|  |  | 유저2 (회원)                     2025.01.16  추천 2       |   |       |
|  |  | 빙결 내성 보스에서는 좀 힘들지 않나요?        [추천] [신고]|   |       |
|  |  +----------------------------------------------------------+   |       |
|  |                                                                  |       |
|  |  댓글 작성                                                       |       |
|  |  닉네임: [________]  비밀번호: [________]  (비회원)               |       |
|  |  +----------------------------------------------------------+   |       |
|  |  | 댓글을 입력하세요...                                     |   |       |
|  |  +----------------------------------------------------------+   |       |
|  |  [등록]                                                          |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  [수정] [삭제]  (작성자 본인에게만 표시)                                    |
|                                                                            |
+============================================================================+
```

### 9.4 조합 등록 페이지

8.2절 데스크톱 UX 플로우 및 8.3절 모바일 UX 플로우 참조

### 9.5 캐릭터 목록 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]         [로그인]       |
+============================================================================+
|                                                                            |
|  캐릭터 목록                                                               |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  필터: [클래스: 전체v] [속성: 전체v] [등급: 전체v]  검색: [___________]     |
|                                                                            |
|  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+              |
|  |[초상] | |[초상] | |[초상] | |[초상] | |[초상] | |[초상] |              |
|  |콜리나 | |크루크 | |캐릭C  | |캐릭D  | |캐릭E  | |캐릭F  |              |
|  |Sentinl| |Vangrd | |Bulwrk | |Supprt | |Sentinl| |Vangrd |              |
|  |빙결 SSR| |전도 SSR| |물리 SR| |탁류 SSR| |연소 SSR| |산성 SR|              |
|  |사용률  | |사용률  | |사용률  | |사용률  | |사용률  | |사용률  |              |
|  | 29%   | | 24%   | | 22%   | | 20%   | | 18%   | | 15%   |              |
|  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+              |
|  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+              |
|  |  ...  | |  ...  | |  ...  | |  ...  | |  ...  | |  ...  |              |
|  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+              |
|                                                                            |
+============================================================================+
```

### 9.6 캐릭터 상세 페이지

```
+============================================================================+
|  < 캐릭터 목록으로                                                         |
|                                                                            |
|  +--- 캐릭터 정보 ------------------------------------------------+       |
|  |                                                                  |       |
|  |  +--------+  콜리나 (Collina)                                    |       |
|  |  | [대형  |  클래스: Sentinel | 속성: 빙결 | 등급: SSR           |       |
|  |  |  초상  |  무기 타입: 소총                                     |       |
|  |  |  화] |                                                       |       |
|  |  +--------+  스탯: HP 1200 | ATK 450 | DEF 200                  |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  +--- 사용 통계 --------------------------------------------------+       |
|  |                                                                  |       |
|  |  전체 사용률: 29% (156개 조합 중 45개)                           |       |
|  |                                                                  |       |
|  |  콘텐츠별: PvP 20회 | 길드레이드 15회 | 스토리 10회              |       |
|  |                                                                  |       |
|  |  함께 많이 쓰이는 캐릭터:                                        |       |
|  |  [크루크 67%] [캐릭C 54%] [캐릭D 41%] [캐릭E 33%] [캐릭F 28%]  |       |
|  |                                                                  |       |
|  |  인기 무기:                                                      |       |
|  |  빙결의 검 (84%) | 범용 소총 (12%) | 기타 (4%)                   |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  +--- 이 캐릭터가 포함된 조합 ----------------------------------------+    |
|  |                                                                     |    |
|  |  +----------+  +----------+  +----------+                           |    |
|  |  | [캐릭5명] |  | [캐릭5명] |  | [캐릭5명] |                           |    |
|  |  | PvP 빙결 |  | 레이드   |  | 스토리   |                           |    |
|  |  +----------+  +----------+  +----------+                           |    |
|  |                                                [더보기 ->]          |    |
|  +---------------------------------------------------------------------+    |
|                                                                            |
+============================================================================+
```

### 9.7 티어리스트 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]         [로그인]       |
+============================================================================+
|                                                                            |
|  커뮤니티 티어리스트                                                       |
|  -----------------------------------------------------------------------   |
|                                                                            |
|  콘텐츠: [PvP] [스토리] [길드레이드] [보급작전] [모의작전] [이벤트]        |
|           ====                                                             |
|                                                                            |
|  투표 참여: 482명  |  마지막 업데이트: 2025.01.15                           |
|                                                                            |
|  +--- S 티어 (최상) -----------------------------------------------+      |
|  |  +-------+ +-------+ +-------+ +-------+                        |      |
|  |  |[초상] | |[초상] | |[초상] | |[초상] |                        |      |
|  |  |콜리나 | |크루크 | |캐릭X  | |캐릭Y  |                        |      |
|  |  |투표245| |투표230| |투표198| |투표187|  [내 투표: S v]        |      |
|  |  | (NEW) | | (=)   | | (UP)  | | (DOWN)|                        |      |
|  |  +-------+ +-------+ +-------+ +-------+                        |      |
|  +------------------------------------------------------------------+      |
|                                                                            |
|  +--- A 티어 (상) -------------------------------------------------+      |
|  |  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+   |      |
|  |  |[초상] | |[초상] | |[초상] | |[초상] | |[초상] | |[초상] |   |      |
|  |  |캐릭A  | |캐릭B  | |캐릭C  | |캐릭D  | |캐릭E  | |캐릭F  |   |      |
|  |  +-------+ +-------+ +-------+ +-------+ +-------+ +-------+   |      |
|  +------------------------------------------------------------------+      |
|                                                                            |
|  +--- B 티어 (중) -------------------------------------------------+      |
|  |  +-------+ +-------+ +-------+                                   |      |
|  |  |  ...  | |  ...  | |  ...  |                                   |      |
|  |  +-------+ +-------+ +-------+                                   |      |
|  +------------------------------------------------------------------+      |
|                                                                            |
|  +--- C 티어 (하) -------------------------------------------------+      |
|  |  ...                                                              |      |
|  +------------------------------------------------------------------+      |
|                                                                            |
|  +--- D 티어 (최하) -----------------------------------------------+      |
|  |  ...                                                              |      |
|  +------------------------------------------------------------------+      |
|                                                                            |
|  +--- 투표하기 (로그인 필요) --------------------------------------+       |
|  |  캐릭터 선택: [콜리나      v]                                    |       |
|  |  티어 선택:   (S) (A) (B) (C) (D)                                |       |
|  |  [투표하기]                                                      |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
+============================================================================+
```

### 9.8 유저 프로필 페이지

```
+============================================================================+
|  GF2 Comps    [홈] [조합 목록] [캐릭터] [티어리스트]  [알림3] [프로필]      |
+============================================================================+
|                                                                            |
|  +--- 프로필 정보 ------------------------------------------------+       |
|  |                                                                  |       |
|  |  +--------+  닉네임                                  [수정]     |       |
|  |  |[프로필]|  Google 로그인                                       |       |
|  |  |[이미지]|  가입일: 2025.01.01                                  |       |
|  |  +--------+  뱃지: [골드 기여자]                                 |       |
|  |                                                                  |       |
|  |  등록 조합: 23개  |  받은 추천: 156회  |  댓글: 45개             |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
|  탭: [내 조합] [투표 이력] [알림]                                          |
|       ========                                                             |
|                                                                            |
|  +--- 내 조합 목록 -----------------------------------------------+       |
|  |                                                                  |       |
|  |  +----------+  +----------+  +----------+                        |       |
|  |  | [캐릭5명] |  | [캐릭5명] |  | [캐릭5명] |                        |       |
|  |  | PvP 빙결 |  | 레이드   |  | 스토리   |                        |       |
|  |  | UP42 DN3 |  | UP38 DN1 |  | UP35 DN2 |                        |       |
|  |  | [수정]   |  | [수정]   |  | [수정]   |                        |       |
|  |  | [삭제]   |  | [삭제]   |  | [삭제]   |                        |       |
|  |  +----------+  +----------+  +----------+                        |       |
|  |                                                                  |       |
|  +------------------------------------------------------------------+       |
|                                                                            |
+============================================================================+
```

---

## 10. OG 이미지 동적 생성

### 10.1 목적

조합 링크를 SNS/메신저에 공유할 때, OG 이미지에 조합에 포함된 캐릭터 4~5명의 초상화와 조합 제목을 표시하여 시각적 미리보기를 제공한다.

### 10.2 구현 방안: Satori + sharp 기반 서버사이드 생성

**Satori**를 사용하여 JSX/HTML을 SVG로 변환하고, **sharp**로 PNG 변환한다. `@vercel/og`는 Next.js 전용이므로 SvelteKit에서는 Satori를 직접 사용한다.

**아키텍처:**

```
요청: GET /api/og/compositions/:id
  |
  v
SvelteKit server route (+server.ts)
  |
  +---> Supabase에서 조합 데이터 조회 (캐릭터 초상화 URL, 제목, 콘텐츠 태그)
  |
  +---> 캐시 확인 (Supabase Storage 또는 메모리 캐시)
  |       |
  |       +--- 캐시 HIT ---> 캐시된 이미지 반환
  |       |
  |       +--- 캐시 MISS --->
  |               |
  |               +---> Satori로 HTML -> SVG 변환
  |               |       (캐릭터 초상화 5개 + 제목 + 태그 + 로고)
  |               |
  |               +---> sharp로 SVG -> PNG 변환 (1200x630)
  |               |
  |               +---> Supabase Storage에 캐시 저장
  |               |
  |               +---> PNG 응답 반환
```

**SvelteKit server route 구현:**

```typescript
// src/routes/api/og/compositions/[id]/+server.ts
import satori from 'satori';
import sharp from 'sharp';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, locals }) => {
  const { id } = params;

  // 1. 캐시 확인
  const cached = await checkOgCache(id);
  if (cached) {
    return new Response(cached, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800',
      }
    });
  }

  // 2. 조합 데이터 조회
  const composition = await getCompositionForOg(locals.supabase, id);
  if (!composition) {
    return new Response('Not Found', { status: 404 });
  }

  // 3. 캐릭터 초상화 이미지를 ArrayBuffer로 가져오기
  const portraits = await Promise.all(
    composition.slots.map(slot =>
      fetch(slot.character_portrait).then(r => r.arrayBuffer())
    )
  );

  // 4. Satori로 SVG 생성
  const svg = await satori(
    {
      type: 'div',
      props: {
        style: {
          display: 'flex',
          width: '1200px',
          height: '630px',
          background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
          padding: '40px',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        },
        children: [
          // 로고
          { type: 'div', props: {
            children: 'GF2 Comps',
            style: { color: '#8b5cf6', fontSize: '28px', marginBottom: '20px' }
          }},
          // 캐릭터 초상화 5개 (가로 배치)
          { type: 'div', props: {
            style: { display: 'flex', gap: '16px', marginBottom: '30px' },
            children: portraits.map((buf, i) => ({
              type: 'img',
              props: {
                src: `data:image/webp;base64,${Buffer.from(buf).toString('base64')}`,
                width: 160,
                height: 160,
                style: { borderRadius: '16px', border: '3px solid #8b5cf6' }
              }
            }))
          }},
          // 조합 제목
          { type: 'div', props: {
            children: composition.title,
            style: { color: '#ffffff', fontSize: '36px', fontWeight: 'bold' }
          }},
          // 콘텐츠 태그
          { type: 'div', props: {
            style: { display: 'flex', gap: '8px', marginTop: '12px' },
            children: composition.content_tags.map(tag => ({
              type: 'span',
              props: {
                children: tag,
                style: {
                  color: '#e2e8f0',
                  background: '#4a5568',
                  padding: '4px 12px',
                  borderRadius: '12px',
                  fontSize: '18px'
                }
              }
            }))
          }},
        ]
      }
    },
    {
      width: 1200,
      height: 630,
      fonts: [/* 한국어 폰트 로드 */],
    }
  );

  // 5. sharp로 PNG 변환
  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  // 6. 캐시 저장
  await saveOgCache(id, png);

  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
    }
  });
};
```

**메타 태그 설정 (조합 상세 페이지):**

```typescript
// src/routes/compositions/[id]/+page.server.ts
export const load = async ({ params, url }) => {
  const composition = await getComposition(params.id);
  return {
    composition,
    meta: {
      title: `${composition.title} - GF2 Comps`,
      description: composition.description.slice(0, 155),
      ogImage: `${url.origin}/api/og/compositions/${params.id}`,
    }
  };
};
```

```svelte
<!-- src/routes/compositions/[id]/+page.svelte -->
<svelte:head>
  <title>{data.meta.title}</title>
  <meta property="og:title" content={data.meta.title} />
  <meta property="og:description" content={data.meta.description} />
  <meta property="og:image" content={data.meta.ogImage} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>
```

### 10.3 캐싱 전략

| 계층 | 방식 | TTL | 무효화 |
|------|------|-----|--------|
| CDN (Vercel Edge) | `s-maxage=604800` | 7일 | 조합 수정 시 revalidate |
| 브라우저 | `max-age=86400` | 1일 | - |
| Supabase Storage | OG 이미지 파일 저장 | 무기한 | 조합 수정 시 재생성 |

**캐시 무효화 트리거:**
- 조합 수정(PUT) 시: 해당 조합의 OG 이미지 캐시 삭제 -> 다음 요청 시 재생성
- 캐릭터 초상화 변경 시: 해당 캐릭터가 포함된 모든 조합의 OG 캐시 일괄 삭제

---

## 11. 프론트엔드 컴포넌트 트리

### 11.1 주요 공유 컴포넌트 목록

| 컴포넌트 | 설명 | 사용처 |
|----------|------|--------|
| `CharacterPortrait` | 캐릭터 초상화 + 클래스/속성 뱃지 | 전역 |
| `CharacterCard` | 초상화 + 이름 + 클래스 + 속성 + 등급 | 캐릭터 목록, 빌더 |
| `CompositionCard` | 조합 카드 (캐릭터 5명 + 메타 정보) | 메인, 조합 목록 |
| `CompositionSlot` | 조합 슬롯 (빈 슬롯/채워진 슬롯) | 빌더, 조합 상세 |
| `VoteButton` | 추천/비추천 버튼 + 카운트 | 조합 상세 |
| `ContentTagBadge` | 콘텐츠 태그 뱃지 (PvP, 스토리 등) | 전역 |
| `ClassIcon` | 클래스 아이콘 (Bulwark 등) | 전역 |
| `AttributeIcon` | 속성 아이콘 (빙결, 전도 등) | 전역 |
| `RarityBadge` | 등급 뱃지 (SSR, SR) | 전역 |
| `CommentSection` | 댓글 영역 (목록 + 작성 폼) | 조합 상세 |
| `CommentItem` | 댓글 1개 (대댓글 포함) | 댓글 영역 |
| `FilterSidebar` | 필터 사이드바 (콘텐츠, 클래스, 속성) | 조합 목록 |
| `Pagination` | 페이지네이션 UI | 목록 페이지 |
| `SearchBar` | 검색 입력 (디바운스) | 전역 |
| `TierRow` | 티어 행 (S/A/B/C/D + 캐릭터 나열) | 티어리스트 |
| `WeaponSelector` | 무기 선택 드롭다운 | 빌더 |
| `MarkdownRenderer` | 마크다운 본문 렌더러 | 조합 상세 |
| `MarkdownEditor` | 마크다운 에디터 (미리보기 포함) | 빌더 |
| `NotificationBell` | 알림 벨 아이콘 + 카운트 | 헤더 |
| `UserBadge` | 유저 뱃지 (등급별) | 프로필, 댓글 |
| `Modal` | 범용 모달 | 전역 |
| `Toast` | 토스트 알림 | 전역 |
| `Skeleton` | 로딩 스켈레톤 | 전역 |

### 11.2 컴포넌트 계층 구조

```
src/lib/components/
  layout/
    Header.svelte                    # 상단 네비게이션 바
    Footer.svelte                    # 하단 푸터
    Sidebar.svelte                   # 모바일 사이드 메뉴
    PageContainer.svelte             # 페이지 레이아웃 래퍼

  common/
    Modal.svelte                     # 범용 모달
    Toast.svelte                     # 토스트 알림
    Skeleton.svelte                  # 로딩 스켈레톤
    Pagination.svelte                # 페이지네이션
    SearchBar.svelte                 # 검색바 (디바운스)
    MarkdownRenderer.svelte          # 마크다운 렌더러
    MarkdownEditor.svelte            # 마크다운 에디터
    EmptyState.svelte                # 빈 상태 표시
    ErrorBoundary.svelte             # 에러 바운더리

  character/
    CharacterPortrait.svelte         # 초상화 (크기 변형: sm/md/lg)
    CharacterCard.svelte             # 카드 (목록, 선택 패널용)
      CharacterPortrait.svelte
      ClassIcon.svelte
      AttributeIcon.svelte
      RarityBadge.svelte
    CharacterGrid.svelte             # 캐릭터 그리드 (필터 포함)
      CharacterCard.svelte (반복)
    CharacterDetail.svelte           # 캐릭터 상세 정보
    CharacterStats.svelte            # 캐릭터 사용 통계
      SynergyList.svelte             # 시너지 캐릭터 목록
      WeaponUsageChart.svelte        # 무기 사용률 차트

  composition/
    CompositionCard.svelte           # 조합 카드 (목록용)
      CharacterPortrait.svelte (x5)
      ContentTagBadge.svelte (xN)
      VoteCount.svelte
    CompositionGrid.svelte           # 조합 카드 그리드
      CompositionCard.svelte (반복)
    CompositionDetail.svelte         # 조합 상세 전체
      CompositionSlotList.svelte     # 슬롯 목록
        CompositionSlot.svelte (x5)  # 개별 슬롯
          CharacterPortrait.svelte
          WeaponInfo.svelte
      VoteSection.svelte             # 투표 영역
        VoteButton.svelte (x2)
      AlternativeList.svelte         # 대체 캐릭터 목록
      CommentSection.svelte          # 댓글 영역
        CommentItem.svelte (반복)    # 댓글 아이템
          CommentItem.svelte (대댓글)
        CommentForm.svelte           # 댓글 작성 폼

  builder/
    CompositionBuilder.svelte        # 빌더 메인 (3단계 스텝)
      BuilderStepIndicator.svelte    # 스텝 인디케이터
      BuilderStep1.svelte            # 기본 정보 입력
        ContentTagSelector.svelte    # 콘텐츠 태그 선택
      BuilderStep2.svelte            # 캐릭터 선택 (DnD)
        CharacterPickerPanel.svelte  # 캐릭터 선택 패널 (좌측)
          CharacterGrid.svelte
        SlotPanel.svelte             # 슬롯 패널 (우측)
          BuilderSlot.svelte (x5)    # DnD 대상 슬롯
        SlotDetailPanel.svelte       # 슬롯 상세 설정
          WeaponSelector.svelte
      BuilderStep3.svelte            # 상세 설명 입력
        MarkdownEditor.svelte
        AlternativeEditor.svelte     # 대체 캐릭터 편집
        GuestInfoForm.svelte         # 비회원 정보 폼
        CompositionPreview.svelte    # 미리보기 카드

  tier/
    TierList.svelte                  # 티어리스트 전체
      TierRow.svelte (x5)           # 티어 행 (S~D)
        CharacterPortrait.svelte (xN)
    TierVoteForm.svelte              # 티어 투표 폼

  filter/
    FilterSidebar.svelte             # 필터 사이드바
      ContentFilter.svelte           # 콘텐츠 필터
      CharacterFilter.svelte         # 캐릭터 포함 필터
      ClassFilter.svelte             # 클래스 필터
      AttributeFilter.svelte         # 속성 필터
    SortSelector.svelte              # 정렬 선택

  user/
    UserProfile.svelte               # 프로필 카드
      UserBadge.svelte
    UserCompositions.svelte          # 내 조합 목록
    NotificationBell.svelte          # 알림 벨
    NotificationList.svelte          # 알림 목록
      NotificationItem.svelte

  icons/
    ClassIcon.svelte                 # 클래스 아이콘
    AttributeIcon.svelte             # 속성 아이콘
    RarityBadge.svelte               # 등급 뱃지
    ContentTagBadge.svelte           # 콘텐츠 태그 뱃지

src/lib/stores/
  compositionBuilder.ts              # 빌더 상태 (섹션 8.4)
  realtimeVote.ts                    # 실시간 투표 (섹션 3.5)
  auth.ts                           # 인증 상태
  filter.ts                         # 필터 상태 (URL 쿼리와 동기화)
  notifications.ts                  # 알림 상태
  toast.ts                          # 토스트 알림 상태

src/routes/
  +layout.svelte                    # 루트 레이아웃 (Header, Footer)
  +layout.server.ts                 # 세션 로드
  +page.svelte                      # 메인 페이지
  compositions/
    +page.svelte                    # 조합 목록 페이지
    +page.server.ts                 # SSR 데이터 로드
    [id]/
      +page.svelte                  # 조합 상세 페이지
      +page.server.ts               # SSR 데이터 + 메타 태그
      edit/
        +page.svelte                # 조합 수정 페이지
    create/
      +page.svelte                  # 조합 등록 페이지 (빌더)
  characters/
    +page.svelte                    # 캐릭터 목록 페이지
    [id]/
      +page.svelte                  # 캐릭터 상세 페이지
  tier-list/
    +page.svelte                    # 티어리스트 페이지
  profile/
    +page.svelte                    # 유저 프로필 페이지
  auth/
    callback/
      +server.ts                    # OAuth 콜백
  admin/
    +layout.svelte                  # 관리자 레이아웃 (가드)
    +page.svelte                    # 관리자 대시보드
    reports/
      +page.svelte                  # 신고 관리
    characters/
      +page.svelte                  # 캐릭터 데이터 관리
    crawl/
      +page.svelte                  # 크롤링 관리
```
