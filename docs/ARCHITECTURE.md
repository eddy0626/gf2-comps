# GF2 Comps - 시스템 아키텍처 설계서

> 소녀전선2: 망명 캐릭터 조합 공유 커뮤니티
> 기술 스택: SvelteKit + Supabase + Cloudflare Pages
> 최종 수정: 2026-02-25

---

## 1. 시스템 아키텍처 개요

### 1.1 전체 시스템 구성도

```
┌─────────────────────────────────────────────────────────────────────┐
│                        클라이언트 (브라우저)                           │
│   ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│   │  SvelteKit   │  │  Service     │  │  브라우저 알림            │  │
│   │  SPA/SSR UI  │  │  Worker      │  │  (Push Notification)     │  │
│   └──────┬───────┘  └──────────────┘  └──────────────────────────┘  │
└──────────┼──────────────────────────────────────────────────────────┘
           │ HTTPS
           ▼
┌──────────────────────────────────────────────────────────────────────┐
│                  Cloudflare 엣지 네트워크                              │
│  ┌────────────┐  ┌────────────────┐  ┌─────────────────────────┐    │
│  │  CDN       │  │  Pages         │  │  Workers (Rate Limit)   │    │
│  │  (정적자산) │  │  (SSR 렌더링)  │  │  (미들웨어)              │    │
│  └────────────┘  └───────┬────────┘  └─────────────────────────┘    │
└──────────────────────────┼──────────────────────────────────────────┘
                           │ HTTPS
                           ▼
┌──────────────────────────────────────────────────────────────────────┐
│                         Supabase (BaaS)                              │
│                                                                      │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐ ┌─────────────┐ │
│  │PostgreSQL│ │  Auth    │ │ Storage  │ │Realtime│ │   Edge      │ │
│  │  (RLS)   │ │ (OAuth)  │ │ (이미지) │ │ (WS)   │ │  Functions  │ │
│  └──────────┘ └──────────┘ └──────────┘ └────────┘ └─────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
                           ▲
                           │ 스케줄링 (cron)
┌──────────────────────────┴──────────────────────────────────────────┐
│                    데이터 수집 파이프라인                               │
│  ┌──────────────────┐    ┌──────────────────────────────────────┐   │
│  │  GitHub Actions  │    │  Dimbreath/GFL2Data (GitHub Raw)     │   │
│  │  (스케줄러)      │───▶│  gf2.mcc.wiki (보조 크롤링)          │   │
│  └──────────────────┘    └──────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

### 1.2 주요 컴포넌트 간 관계

| 컴포넌트 | 역할 | 통신 방식 |
|----------|------|-----------|
| SvelteKit App | UI 렌더링, 라우팅, SSR | HTTP/HTTPS |
| Cloudflare Pages | 호스팅, CDN, 엣지 렌더링 | HTTP/HTTPS |
| Supabase PostgreSQL | 데이터 저장, RLS 기반 접근 제어 | REST API / PostgREST |
| Supabase Auth | OAuth 인증, 세션 관리 | REST API |
| Supabase Realtime | 실시간 투표 반영 | WebSocket |
| Supabase Storage | 캐릭터 이미지 저장/서빙 | REST API + CDN |
| Supabase Edge Functions | 서버리스 백엔드 로직 | HTTP (Deno Runtime) |
| GitHub Actions | 데이터 수집 스케줄러 | cron + GitHub API |

### 1.3 데이터 흐름 요약

```
[사용자 요청] → Cloudflare CDN (캐시 히트?)
    ├─ YES → 캐시된 응답 반환
    └─ NO  → Cloudflare Pages Workers (SSR)
                  → Supabase REST API (데이터 조회)
                  → HTML 렌더링 후 응답 + 캐시 저장
```

---

## 2. SvelteKit 애플리케이션 구조

### 2.1 프로젝트 디렉토리 구조

```
gf2-comps/
├── src/
│   ├── routes/                    # 파일 기반 라우팅
│   │   ├── +layout.svelte         # 루트 레이아웃 (네비게이션, 다크테마)
│   │   ├── +layout.server.ts      # 루트 서버 레이아웃 (세션 로드)
│   │   ├── +page.svelte           # 메인 페이지 (인기 조합, 최신 조합)
│   │   ├── +page.server.ts        # 메인 페이지 서버 로드
│   │   │
│   │   ├── comps/                 # 조합 관련
│   │   │   ├── +page.svelte       # 조합 목록 (필터, 검색, 정렬)
│   │   │   ├── +page.server.ts    # 조합 목록 서버 로드
│   │   │   ├── new/
│   │   │   │   ├── +page.svelte   # 조합 등록 (드래그&드롭 빌더)
│   │   │   │   └── +page.server.ts
│   │   │   └── [id]/
│   │   │       ├── +page.svelte   # 조합 상세
│   │   │       ├── +page.server.ts
│   │   │       └── edit/
│   │   │           ├── +page.svelte
│   │   │           └── +page.server.ts
│   │   │
│   │   ├── characters/            # 캐릭터 관련
│   │   │   ├── +page.svelte       # 캐릭터 목록
│   │   │   ├── +page.server.ts
│   │   │   └── [slug]/
│   │   │       ├── +page.svelte   # 캐릭터 상세 + 포함된 조합
│   │   │       └── +page.server.ts
│   │   │
│   │   ├── tierlist/              # 티어리스트
│   │   │   ├── +page.svelte       # 콘텐츠별 티어리스트
│   │   │   └── +page.server.ts
│   │   │
│   │   ├── stats/                 # 통계
│   │   │   ├── +page.svelte       # 캐릭터 사용 통계
│   │   │   └── +page.server.ts
│   │   │
│   │   ├── profile/               # 유저 프로필
│   │   │   ├── +page.svelte
│   │   │   └── +page.server.ts
│   │   │
│   │   ├── admin/                 # 관리자 페이지
│   │   │   ├── +layout.server.ts  # 관리자 권한 체크
│   │   │   ├── characters/
│   │   │   ├── reports/
│   │   │   └── crawl/
│   │   │
│   │   ├── auth/                  # 인증 관련
│   │   │   ├── callback/
│   │   │   │   └── +server.ts     # OAuth 콜백 처리
│   │   │   ├── login/
│   │   │   │   └── +page.svelte
│   │   │   └── logout/
│   │   │       └── +server.ts
│   │   │
│   │   └── api/                   # API 엔드포인트 (서버 전용)
│   │       ├── vote/
│   │       │   └── +server.ts     # 투표 처리
│   │       ├── comment/
│   │       │   └── +server.ts     # 댓글 처리
│   │       └── report/
│   │           └── +server.ts     # 신고 처리
│   │
│   ├── lib/                       # 공유 라이브러리 ($lib 별칭)
│   │   ├── components/            # 재사용 UI 컴포넌트
│   │   │   ├── ui/                # 기본 UI (Button, Modal, Input 등)
│   │   │   ├── character/         # 캐릭터 관련 컴포넌트
│   │   │   │   ├── CharacterCard.svelte
│   │   │   │   ├── CharacterSlot.svelte
│   │   │   │   ├── CharacterGrid.svelte
│   │   │   │   └── ClassIcon.svelte
│   │   │   ├── comp/              # 조합 관련 컴포넌트
│   │   │   │   ├── CompCard.svelte
│   │   │   │   ├── CompBuilder.svelte
│   │   │   │   ├── CompDetail.svelte
│   │   │   │   └── SlotPanel.svelte
│   │   │   ├── vote/              # 투표 컴포넌트
│   │   │   │   └── VoteButtons.svelte
│   │   │   ├── comment/           # 댓글 컴포넌트
│   │   │   │   ├── CommentList.svelte
│   │   │   │   ├── CommentForm.svelte
│   │   │   │   └── CommentItem.svelte
│   │   │   ├── tierlist/          # 티어리스트 컴포넌트
│   │   │   │   ├── TierRow.svelte
│   │   │   │   └── TierVoteModal.svelte
│   │   │   └── layout/            # 레이아웃 컴포넌트
│   │   │       ├── Navbar.svelte
│   │   │       ├── Footer.svelte
│   │   │       ├── Sidebar.svelte
│   │   │       └── ThemeToggle.svelte
│   │   │
│   │   ├── server/                # 서버 전용 코드 ($lib/server)
│   │   │   ├── supabase.ts        # Supabase 서버 클라이언트
│   │   │   ├── auth.ts            # 인증 헬퍼
│   │   │   └── rate-limit.ts      # Rate limiting 로직
│   │   │
│   │   ├── stores/                # Svelte 5 상태 관리
│   │   │   ├── auth.svelte.ts     # 인증 상태 (runes)
│   │   │   ├── theme.svelte.ts    # 테마 상태
│   │   │   ├── filter.svelte.ts   # 필터 상태
│   │   │   └── toast.svelte.ts    # 토스트 알림 상태
│   │   │
│   │   ├── types/                 # TypeScript 타입 정의
│   │   │   ├── database.ts        # Supabase 자동 생성 타입
│   │   │   ├── character.ts
│   │   │   ├── composition.ts
│   │   │   └── vote.ts
│   │   │
│   │   ├── utils/                 # 유틸리티 함수
│   │   │   ├── supabase.ts        # Supabase 브라우저 클라이언트
│   │   │   ├── format.ts          # 포맷팅 유틸
│   │   │   ├── seo.ts             # SEO 메타 태그 생성
│   │   │   └── validators.ts      # 입력 검증
│   │   │
│   │   └── constants/             # 상수 정의
│   │       ├── game.ts            # 게임 관련 상수 (클래스, 속성 등)
│   │       └── config.ts          # 앱 설정
│   │
│   ├── hooks.server.ts            # 서버 훅 (인증, rate limiting)
│   ├── hooks.client.ts            # 클라이언트 훅
│   └── app.html                   # HTML 템플릿
│
├── static/                        # 정적 파일
│   ├── icons/                     # 클래스/속성 아이콘
│   └── og/                        # OG 이미지 템플릿
│
├── supabase/                      # Supabase 로컬 개발 설정
│   ├── migrations/                # DB 마이그레이션
│   ├── functions/                 # Edge Functions
│   └── seed.sql                   # 시드 데이터
│
├── .github/
│   └── workflows/
│       └── data-sync.yml          # 데이터 수집 파이프라인
│
├── svelte.config.js               # SvelteKit 설정 (Cloudflare 어댑터)
├── tailwind.config.ts             # Tailwind CSS 설정
├── vite.config.ts                 # Vite 설정
└── package.json
```

### 2.2 서버 사이드 vs 클라이언트 사이드 렌더링 전략

SvelteKit은 페이지 특성에 따라 SSR, SSG, CSR을 유연하게 혼합 적용한다.

| 페이지 | 렌더링 전략 | 근거 |
|--------|-------------|------|
| 메인 페이지 (`/`) | SSR + 캐시 | 인기 조합이 자주 변경되므로 SSR, 단 짧은 TTL 캐시 |
| 조합 목록 (`/comps`) | SSR | 필터/정렬 파라미터에 따라 동적 렌더링 필요 |
| 조합 상세 (`/comps/[id]`) | SSR + 캐시 | SEO 필수, 투표 수는 클라이언트에서 Realtime 갱신 |
| 조합 등록 (`/comps/new`) | CSR | 드래그&드롭 인터랙션 중심, SEO 불필요 |
| 캐릭터 목록 (`/characters`) | SSG (prerender) | 데이터 변경 빈도 낮음, 빌드 시 생성 |
| 캐릭터 상세 (`/characters/[slug]`) | SSG (prerender) | 동일 근거 |
| 티어리스트 (`/tierlist`) | SSR + 캐시 | 투표 집계 반영 필요, 30분 캐시 |
| 통계 (`/stats`) | SSR + 캐시 | 집계 데이터, 1시간 캐시 |
| 프로필 (`/profile`) | SSR (인증 필수) | 개인화 데이터, 캐시 불가 |
| 관리자 (`/admin/*`) | CSR (인증 필수) | SEO 불필요, 관리 도구 |

각 페이지의 `+page.ts` 또는 `+page.server.ts`에서 다음과 같이 설정한다:

```typescript
// SSG 예시: src/routes/characters/+page.ts
export const prerender = true;

// SSR 예시 (기본값): src/routes/comps/+page.server.ts
// SvelteKit 기본이 SSR이므로 별도 설정 불필요

// CSR 예시: src/routes/comps/new/+page.ts
export const ssr = false;
```

### 2.3 라우팅 구조

```
/                          메인 (인기/최신 조합 미리보기)
/comps                     조합 목록 (필터, 검색, 정렬)
/comps/new                 조합 등록 (드래그&드롭 빌더)
/comps/[id]                조합 상세 (캐릭터 구성, 투표, 댓글)
/comps/[id]/edit           조합 수정 (작성자 본인만)
/characters                캐릭터 목록 (그리드)
/characters/[slug]         캐릭터 상세 + 포함된 조합
/tierlist                  콘텐츠별 티어리스트
/stats                     캐릭터 사용 통계 / 시너지
/auth/login                로그인 (Google, Discord)
/auth/callback             OAuth 콜백
/auth/logout               로그아웃
/profile                   내 프로필 / 등록 조합 관리
/admin/characters          관리자 - 캐릭터 데이터 관리
/admin/reports             관리자 - 신고 관리
/admin/crawl               관리자 - 크롤링 상태/수동 실행
```

### 2.4 상태 관리 전략

Svelte 5의 Runes 시스템을 활용하여 상태를 관리한다. 외부 상태 관리 라이브러리 없이 Svelte 내장 기능만으로 구현한다.

**1) 서버 상태: `+page.server.ts` load 함수**

페이지 데이터(조합 목록, 캐릭터 정보 등)는 서버 load 함수에서 Supabase를 통해 조회하고, 페이지 컴포넌트에 `data` prop으로 전달한다.

```typescript
// src/routes/comps/+page.server.ts
export async function load({ locals, url }) {
  const { supabase } = locals;
  const filter = url.searchParams.get('content') ?? 'all';
  const sort = url.searchParams.get('sort') ?? 'votes';

  const { data: comps } = await supabase
    .from('compositions')
    .select('*, composition_slots(*, characters(*))')
    .order(sort === 'votes' ? 'vote_score' : 'created_at', { ascending: false });

  return { comps, filter, sort };
}
```

**2) 클라이언트 전역 상태: Svelte 5 Runes (`$state`, `$derived`)**

인증 상태, 테마, 토스트 알림 등 전역으로 공유되는 상태는 `.svelte.ts` 파일에서 runes로 관리한다.

```typescript
// src/lib/stores/auth.svelte.ts
import type { User, Session } from '@supabase/supabase-js';

let user = $state<User | null>(null);
let session = $state<Session | null>(null);
const isLoggedIn = $derived(user !== null);

export function getAuthState() {
  return {
    get user() { return user; },
    set user(v: User | null) { user = v; },
    get session() { return session; },
    set session(v: Session | null) { session = v; },
    get isLoggedIn() { return isLoggedIn; }
  };
}
```

**3) 컴포넌트 로컬 상태: `$state`, `$props`**

개별 컴포넌트 내부의 상태(폼 입력, 토글 등)는 컴포넌트 내에서 `$state`로 선언한다. 부모-자식 간 데이터 전달은 `$props()`를 사용한다.

**4) 실시간 상태: Supabase Realtime**

투표 수 등 실시간 반영이 필요한 데이터는 Supabase Realtime 구독으로 처리한다.

```typescript
// 조합 상세 페이지에서 투표 수 실시간 구독
import { getSupabase } from '$lib/utils/supabase';

let voteScore = $state(initialScore);

$effect(() => {
  const supabase = getSupabase();
  const channel = supabase
    .channel(`comp-votes-${compId}`)
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'votes', filter: `composition_id=eq.${compId}` },
      () => { refreshVoteCount(); }
    )
    .subscribe();

  return () => { supabase.removeChannel(channel); };
});
```

---

## 3. Supabase 통합 설계

### 3.1 PostgreSQL 데이터베이스 활용 방안

Supabase PostgreSQL을 메인 데이터 저장소로 사용한다. PostgREST를 통해 자동 생성되는 REST API를 활용하며, 복잡한 쿼리는 PostgreSQL 함수(RPC)로 처리한다.

**핵심 테이블 구조 (개요)**

```
characters          캐릭터 마스터 데이터
weapons             무기 마스터 데이터
compositions        조합 (제목, 설명, 콘텐츠 태그)
composition_slots   조합 내 슬롯 (캐릭터, 무기, 메모)
votes               추천/비추천 (유저 or IP 기반)
comments            댓글 (대댓글 1단계)
tier_votes          티어 투표
users (auth.users)  Supabase Auth 관리
profiles            유저 프로필 확장 정보
notifications       알림
reports             신고
```

**PostgreSQL 함수 (RPC) 활용**

```sql
-- 투표 점수 집계 함수
CREATE OR REPLACE FUNCTION get_vote_score(comp_id UUID)
RETURNS INTEGER AS $$
  SELECT COALESCE(
    SUM(CASE WHEN vote_type = 'up' THEN 1 ELSE -1 END), 0
  )::INTEGER
  FROM votes WHERE composition_id = comp_id;
$$ LANGUAGE sql STABLE;

-- 캐릭터 사용률 집계 함수
CREATE OR REPLACE FUNCTION get_character_usage_stats()
RETURNS TABLE(character_id UUID, usage_count BIGINT, usage_rate NUMERIC) AS $$
  SELECT
    cs.character_id,
    COUNT(DISTINCT cs.composition_id) AS usage_count,
    ROUND(
      COUNT(DISTINCT cs.composition_id)::NUMERIC /
      NULLIF((SELECT COUNT(*) FROM compositions), 0) * 100, 2
    ) AS usage_rate
  FROM composition_slots cs
  GROUP BY cs.character_id
  ORDER BY usage_count DESC;
$$ LANGUAGE sql STABLE;

-- 캐릭터 시너지 통계 함수
CREATE OR REPLACE FUNCTION get_character_synergy(target_char_id UUID)
RETURNS TABLE(partner_id UUID, partner_name TEXT, co_occurrence BIGINT) AS $$
  SELECT
    cs2.character_id AS partner_id,
    c.name_ko AS partner_name,
    COUNT(*) AS co_occurrence
  FROM composition_slots cs1
  JOIN composition_slots cs2 ON cs1.composition_id = cs2.composition_id
    AND cs1.character_id != cs2.character_id
  JOIN characters c ON c.id = cs2.character_id
  WHERE cs1.character_id = target_char_id
  GROUP BY cs2.character_id, c.name_ko
  ORDER BY co_occurrence DESC;
$$ LANGUAGE sql STABLE;
```

### 3.2 Row Level Security (RLS) 정책 설계

모든 테이블에 RLS를 활성화하여 데이터 접근을 제어한다.

```sql
-- ============================================================
-- compositions 테이블 RLS
-- ============================================================
ALTER TABLE compositions ENABLE ROW LEVEL SECURITY;

-- 누구나 조합 조회 가능
CREATE POLICY "compositions_select_all" ON compositions
  FOR SELECT USING (true);

-- 조합 등록: 인증 유저 또는 비회원(anon) 모두 가능
CREATE POLICY "compositions_insert" ON compositions
  FOR INSERT WITH CHECK (true);

-- 조합 수정: 본인만 (회원은 user_id, 비회원은 guest_password 검증)
CREATE POLICY "compositions_update_owner" ON compositions
  FOR UPDATE USING (
    (auth.uid() IS NOT NULL AND author_user_id = auth.uid())
    OR
    (auth.uid() IS NULL AND author_user_id IS NULL)
  );

-- 조합 삭제: 본인 또는 관리자
CREATE POLICY "compositions_delete" ON compositions
  FOR DELETE USING (
    author_user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================
-- votes 테이블 RLS
-- ============================================================
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;

-- 투표 조회: 누구나
CREATE POLICY "votes_select_all" ON votes
  FOR SELECT USING (true);

-- 투표 등록: 인증 유저는 user_id 기반, 비회원은 IP 기반
CREATE POLICY "votes_insert" ON votes
  FOR INSERT WITH CHECK (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (auth.uid() IS NULL AND user_id IS NULL AND voter_ip IS NOT NULL)
  );

-- 투표 변경/삭제: 본인만
CREATE POLICY "votes_update_own" ON votes
  FOR UPDATE USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR
    (auth.uid() IS NULL AND voter_ip = current_setting('request.headers')::json->>'x-forwarded-for')
  );

-- ============================================================
-- comments 테이블 RLS
-- ============================================================
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

-- 댓글 조회: 누구나
CREATE POLICY "comments_select_all" ON comments
  FOR SELECT USING (NOT is_hidden);

-- 댓글 등록: 누구나
CREATE POLICY "comments_insert" ON comments
  FOR INSERT WITH CHECK (true);

-- 댓글 삭제: 본인 또는 관리자
CREATE POLICY "comments_delete" ON comments
  FOR DELETE USING (
    (auth.uid() IS NOT NULL AND user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================
-- profiles 테이블 RLS
-- ============================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 프로필 조회: 누구나
CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT USING (true);

-- 프로필 수정: 본인만
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (id = auth.uid());
```

### 3.3 Realtime 구독 (투표 실시간 반영)

Supabase Realtime의 Postgres Changes 기능을 사용하여 투표 변경을 실시간으로 반영한다.

**구독 대상 테이블 및 이벤트:**

| 테이블 | 이벤트 | 용도 |
|--------|--------|------|
| `votes` | INSERT, UPDATE, DELETE | 조합 상세 페이지에서 투표 수 실시간 갱신 |
| `comments` | INSERT | 조합 상세 페이지에서 새 댓글 실시간 표시 |
| `notifications` | INSERT | 로그인 유저에게 알림 배지 실시간 갱신 |

**Realtime 활성화 설정:**

```sql
-- Supabase Dashboard 또는 마이그레이션에서 설정
ALTER PUBLICATION supabase_realtime ADD TABLE votes;
ALTER PUBLICATION supabase_realtime ADD TABLE comments;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
```

**클라이언트 구현 패턴:**

```typescript
// src/lib/components/vote/VoteButtons.svelte
<script lang="ts">
  import type { SupabaseClient } from '@supabase/supabase-js';

  let { compId, initialUp, initialDown, supabase }: {
    compId: string;
    initialUp: number;
    initialDown: number;
    supabase: SupabaseClient;
  } = $props();

  let upCount = $state(initialUp);
  let downCount = $state(initialDown);

  $effect(() => {
    const channel = supabase
      .channel(`votes:${compId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'votes',
        filter: `composition_id=eq.${compId}`
      }, async () => {
        // 변경 감지 시 최신 집계 조회
        const { data } = await supabase.rpc('get_vote_counts', { comp_id: compId });
        if (data) {
          upCount = data.up_count;
          downCount = data.down_count;
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  });
</script>
```

### 3.4 Storage (캐릭터 이미지)

Supabase Storage를 사용하여 캐릭터 초상화, 무기 이미지, OG 이미지를 관리한다.

**버킷 구조:**

```
storage/
├── characters/              # 캐릭터 이미지 (공개)
│   ├── portraits/           # 초상화 (256x256 WebP)
│   │   ├── {character_id}.webp
│   │   └── ...
│   ├── thumbnails/          # 썸네일 (64x64 WebP)
│   │   ├── {character_id}.webp
│   │   └── ...
│   └── full/                # 전신 이미지 (원본)
│       ├── {character_id}.webp
│       └── ...
│
├── weapons/                 # 무기 이미지 (공개)
│   ├── {weapon_id}.webp
│   └── ...
│
├── icons/                   # 아이콘 (공개)
│   ├── classes/             # 클래스 아이콘 (Bulwark, Sentinel 등)
│   └── elements/            # 속성 아이콘 (전도, 탁류 등)
│
└── og-images/               # 동적 OG 이미지 (공개)
    └── comps/
        └── {composition_id}.png
```

**Storage 정책:**

```sql
-- 캐릭터 이미지: 누구나 읽기, 관리자만 쓰기
CREATE POLICY "public_read_characters" ON storage.objects
  FOR SELECT USING (bucket_id = 'characters');

CREATE POLICY "admin_write_characters" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'characters'
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
```

### 3.5 Edge Functions 활용 계획

Supabase Edge Functions(Deno 런타임)을 다음 용도로 활용한다:

| Edge Function | 용도 | 트리거 |
|---------------|------|--------|
| `process-vote` | 투표 처리 (중복 검증, IP 체크) | API 호출 |
| `generate-og-image` | 조합별 OG 이미지 동적 생성 | 조합 등록/수정 시 |
| `send-notification` | 알림 생성 (댓글, 추천 알림) | DB Webhook (트리거) |
| `aggregate-stats` | 통계 집계 (사용률, 시너지) | cron (1시간 주기) |
| `sync-character-data` | 데이터 동기화 보조 | GitHub Actions에서 호출 |

```typescript
// supabase/functions/generate-og-image/index.ts
import { serve } from 'https://deno.land/std/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js';

serve(async (req) => {
  const { compositionId } = await req.json();
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // 조합 데이터 조회 → OG 이미지 생성 → Storage 업로드
  // (satori 등을 사용한 SVG → PNG 변환)

  return new Response(JSON.stringify({ success: true }));
});
```

---

## 4. 인증 플로우

### 4.1 Google OAuth 플로우

```
┌─────────┐     ┌────────────┐     ┌──────────────┐     ┌──────────┐
│  유저    │     │  SvelteKit │     │ Supabase Auth│     │  Google  │
│ (브라우저)│     │  (서버)    │     │              │     │  OAuth   │
└────┬────┘     └─────┬──────┘     └──────┬───────┘     └────┬─────┘
     │                │                    │                  │
     │ 1. 구글 로그인  │                    │                  │
     │   버튼 클릭     │                    │                  │
     │───────────────▶│                    │                  │
     │                │ 2. signInWithOAuth │                  │
     │                │   (provider:       │                  │
     │                │    'google')       │                  │
     │                │───────────────────▶│                  │
     │                │                    │ 3. 리다이렉트 URL │
     │                │                    │   생성            │
     │                │◀───────────────────│                  │
     │ 4. Google 로그인 페이지로 리다이렉트  │                  │
     │◀───────────────│                    │                  │
     │                │                    │                  │
     │ 5. Google 계정 선택/인증             │                  │
     │────────────────────────────────────────────────────── ▶│
     │                │                    │                  │
     │ 6. Authorization code + 콜백 리다이렉트                 │
     │◀────────────────────────────────────────────────────── │
     │                │                    │                  │
     │ 7. /auth/callback 요청 (code 포함)  │                  │
     │───────────────▶│                    │                  │
     │                │ 8. exchangeCodeForSession              │
     │                │───────────────────▶│                  │
     │                │                    │ 9. Google에       │
     │                │                    │   토큰 교환        │
     │                │                    │─────────────────▶│
     │                │                    │◀─────────────────│
     │                │ 10. 세션(JWT) +    │                  │
     │                │     유저 정보 반환  │                  │
     │                │◀───────────────────│                  │
     │                │                    │                  │
     │                │ 11. profiles 테이블에                  │
     │                │     유저 프로필 upsert                  │
     │                │───────────────────▶│                  │
     │                │                    │                  │
     │ 12. 세션 쿠키 설정 + 메인 리다이렉트  │                  │
     │◀───────────────│                    │                  │
```

**구현 코드:**

```typescript
// src/routes/auth/login/+page.svelte
<script lang="ts">
  let { data } = $props();

  async function loginWithGoogle() {
    const { error } = await data.supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent'
        }
      }
    });
    if (error) console.error('Google login error:', error);
  }
</script>

// src/routes/auth/callback/+server.ts
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, locals: { supabase } }) => {
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') ?? '/';

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      redirect(303, next);
    }
  }

  redirect(303, '/auth/login?error=auth_failed');
};
```

### 4.2 Discord OAuth 플로우

Discord OAuth도 Google과 동일한 PKCE 플로우를 따르며, Supabase Auth에서 기본 지원한다.

```
[유저] → "Discord로 로그인" 클릭
       → Supabase signInWithOAuth({ provider: 'discord' })
       → Discord 인증 페이지 리다이렉트
       → Discord 계정 인증 + 권한 승인
       → /auth/callback으로 code 전달
       → exchangeCodeForSession(code)
       → 세션 생성 + 프로필 upsert
       → 메인 페이지 리다이렉트
```

**Discord 전용 설정:**

```typescript
async function loginWithDiscord() {
  const { error } = await data.supabase.auth.signInWithOAuth({
    provider: 'discord',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: 'identify email'  // Discord에서 요청할 권한 범위
    }
  });
}
```

**Supabase 대시보드 설정 항목:**
- Discord Application에서 OAuth2 Client ID, Client Secret 발급
- Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
- Supabase Auth > Providers > Discord에 Client ID/Secret 등록

### 4.3 비회원 참여 플로우 (IP 기반 + 닉네임/비밀번호)

비회원은 Supabase의 `anon` 키를 사용하여 API에 접근하며, RLS 정책에 의해 접근 권한이 제어된다.

```
┌──────────────────────────────────────────────────┐
│              비회원 조합 등록 플로우                 │
├──────────────────────────────────────────────────┤
│                                                  │
│  1. 조합 작성 완료 후 "등록" 클릭                   │
│           │                                      │
│           ▼                                      │
│  2. 닉네임 + 비밀번호 입력 모달 표시                │
│     ┌─────────────────────────┐                  │
│     │  닉네임: [____________] │                  │
│     │  비밀번호: [____________]│                  │
│     │  (수정/삭제 시 필요)     │                  │
│     │     [등록하기]           │                  │
│     └─────────────────────────┘                  │
│           │                                      │
│           ▼                                      │
│  3. 서버 측 처리 (SvelteKit API 라우트)             │
│     a. IP 주소 추출 (x-forwarded-for)             │
│     b. Rate limit 체크 (IP당 시간당 5개 제한)       │
│     c. 비밀번호 bcrypt 해싱                        │
│     d. Supabase에 조합 저장                       │
│        - author_user_id: NULL                    │
│        - guest_nickname: 입력값                   │
│        - guest_password_hash: 해시값              │
│        - author_ip: IP 주소 (해시 처리)            │
│           │                                      │
│           ▼                                      │
│  4. 조합 상세 페이지로 리다이렉트                    │
│                                                  │
└──────────────────────────────────────────────────┘
```

**비회원 투표 처리:**

```typescript
// src/routes/api/vote/+server.ts
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createHash } from 'crypto';

export const POST: RequestHandler = async ({ request, locals, getClientAddress }) => {
  const { compositionId, voteType } = await request.json();
  const { supabase, session } = locals;
  const clientIp = getClientAddress();
  const ipHash = createHash('sha256').update(clientIp + 'salt').digest('hex');

  if (session?.user) {
    // 회원: user_id 기반 중복 체크
    const { data: existing } = await supabase
      .from('votes')
      .select('id')
      .eq('composition_id', compositionId)
      .eq('user_id', session.user.id)
      .maybeSingle();

    if (existing) {
      // 기존 투표 변경 또는 취소
      // ...
    }
  } else {
    // 비회원: IP 해시 기반 중복 체크
    const { data: existing } = await supabase
      .from('votes')
      .select('id')
      .eq('composition_id', compositionId)
      .eq('voter_ip_hash', ipHash)
      .maybeSingle();

    if (existing) {
      error(409, '이미 투표하셨습니다.');
    }
  }

  // 투표 저장
  const { error: insertError } = await supabase
    .from('votes')
    .insert({
      composition_id: compositionId,
      vote_type: voteType,
      user_id: session?.user?.id ?? null,
      voter_ip_hash: session?.user ? null : ipHash
    });

  if (insertError) error(500, '투표 처리 중 오류가 발생했습니다.');
  return json({ success: true });
};
```

### 4.4 세션 관리 전략

Supabase의 `@supabase/ssr` 패키지를 사용하여 쿠키 기반 세션을 관리한다.

```typescript
// src/hooks.server.ts
import { createServerClient } from '@supabase/ssr';
import { type Handle } from '@sveltejs/kit';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

export const handle: Handle = async ({ event, resolve }) => {
  // Supabase 서버 클라이언트 생성 (쿠키 기반)
  event.locals.supabase = createServerClient(
    PUBLIC_SUPABASE_URL,
    PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => event.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            event.cookies.set(name, value, { ...options, path: '/' });
          });
        }
      }
    }
  );

  // 세션 검증 (JWT 유효성 확인)
  event.locals.safeGetSession = async () => {
    const { data: { session } } = await event.locals.supabase.auth.getSession();
    if (!session) return { session: null, user: null };

    // getUser()로 JWT를 실제 검증
    const { data: { user }, error } = await event.locals.supabase.auth.getUser();
    if (error) return { session: null, user: null };

    return { session, user };
  };

  return resolve(event, {
    filterSerializedResponseHeaders(name) {
      return name === 'content-range' || name === 'x-supabase-api-version';
    }
  });
};
```

```typescript
// src/routes/+layout.server.ts
export async function load({ locals }) {
  const { session, user } = await locals.safeGetSession();
  return { session, user };
}
```

### 4.5 Supabase Auth 연동 요약

| 항목 | 설정 |
|------|------|
| Google OAuth | Supabase Auth > Google Provider 활성화 |
| Discord OAuth | Supabase Auth > Discord Provider 활성화 |
| 세션 저장소 | HTTP-only 쿠키 (SameSite=Lax) |
| JWT 만료 | 1시간 (자동 갱신) |
| Refresh Token | 7일 (쿠키 저장) |
| 세션 검증 | 모든 서버 요청에서 `safeGetSession()` 호출 |
| 유저 프로필 | `auth.users` 생성 시 트리거로 `profiles` 자동 생성 |

```sql
-- 유저 가입 시 프로필 자동 생성 트리거
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, nickname, avatar_url, provider)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '유저'),
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_app_meta_data->>'provider'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

---

## 5. 호스팅/배포 구조

### 5.1 Vercel vs Cloudflare Pages 비교 분석

| 비교 항목 | Vercel | Cloudflare Pages |
|-----------|--------|-----------------|
| **SvelteKit 지원** | 공식 어댑터 (`adapter-vercel`) | 공식 어댑터 (`adapter-cloudflare`) |
| **무료 대역폭** | 100GB/월 | **무제한** |
| **무료 빌드** | 6,000분/월 | 500회/월 |
| **동시 빌드** | 1 (무료) | 1 (무료) |
| **서버리스 함수** | Serverless + Edge Functions | Workers (Edge 전용) |
| **ISR 지원** | 네이티브 지원 | 미지원 (직접 구현 필요) |
| **에지 네트워크** | 글로벌 (Anycast) | 글로벌 330+ PoP |
| **냉시작(Cold Start)** | ~250ms (Serverless) | **~0ms** (Workers는 V8 Isolate) |
| **KV/캐시 저장소** | Vercel KV (유료) | Workers KV (무료 포함) |
| **한국 리전** | 서울 리전 (ICN1) | 서울 PoP |
| **커스텀 도메인** | 무제한 | 100개/프로젝트 |
| **프리뷰 배포** | PR마다 자동 | 브랜치마다 자동 |
| **가격 (유료)** | Pro $20/월~ | Pro $5/월~ (Workers 별도) |

### 5.2 선택: Cloudflare Pages

**Cloudflare Pages를 선택하는 근거:**

1. **무제한 대역폭**: 본 프로젝트는 완전 무료 서비스로, 수익 없이 운영된다. Vercel의 100GB/월 무료 대역폭은 캐릭터 이미지가 많은 본 사이트에서 초과 위험이 있다. Cloudflare Pages는 대역폭이 무제한이므로 운영 비용 부담이 없다.

2. **Edge 성능**: Cloudflare Workers는 V8 Isolate 기반으로 냉시작이 사실상 0ms이다. 한국 유저 대상 서비스에서 서울 PoP을 통한 엣지 렌더링으로 일관된 응답 속도를 제공한다.

3. **비용 효율성**: 무료 티어로 대부분의 기능을 충당할 수 있으며, 유료 전환 시에도 Vercel 대비 훨씬 저렴하다. 수익 모델이 없는 커뮤니티 프로젝트에 적합하다.

4. **Workers KV 무료 제공**: 캐싱, Rate Limiting 카운터 등에 활용할 수 있는 KV 스토어를 무료로 사용할 수 있다.

5. **SvelteKit 공식 지원**: `@sveltejs/adapter-cloudflare`가 공식 어댑터로 제공되며, SvelteKit의 모든 기능(SSR, API routes, 폼 액션 등)을 지원한다.

**트레이드오프 및 대응 방안:**

| 트레이드오프 | 대응 방안 |
|-------------|----------|
| ISR 미지원 | SSR + `Cache-Control` 헤더로 Cloudflare CDN 캐시 활용 (`stale-while-revalidate`) |
| Node.js API 미지원 | Workers 호환 API 사용, `node_compat` 플래그 활용 |
| 빌드 500회/월 제한 | main 브랜치만 프로덕션 배포, 불필요한 빌드 최소화 |

### 5.3 SvelteKit Cloudflare 어댑터 설정

```javascript
// svelte.config.js
import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      routes: {
        include: ['/*'],
        exclude: ['<all>']  // 정적 파일은 Workers를 거치지 않음
      },
      platformProxy: {
        configPath: 'wrangler.toml',
        persist: { path: '.wrangler/state/v3' }
      }
    })
  }
};

export default config;
```

### 5.4 CI/CD 파이프라인

```
┌──────────┐     ┌──────────┐     ┌───────────────┐     ┌──────────┐
│  개발자   │────▶│  GitHub  │────▶│ Cloudflare    │────▶│   배포   │
│  (Push)  │     │  Repo    │     │ Pages Build   │     │  (Edge)  │
└──────────┘     └──────────┘     └───────────────┘     └──────────┘
                      │
                      │ PR 생성 시
                      ▼
                 ┌──────────┐
                 │ Preview  │ (PR별 프리뷰 URL)
                 │ Deploy   │
                 └──────────┘
```

**GitHub Actions 워크플로우 (린트/테스트):**

```yaml
# .github/workflows/ci.yml
name: CI
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm run check          # svelte-check
      - run: pnpm run lint            # eslint
      - run: pnpm run test:unit       # vitest
```

**Cloudflare Pages 연동:**
- GitHub 저장소를 Cloudflare Pages에 연결
- `main` 브랜치 push 시 프로덕션 자동 배포
- PR 생성 시 프리뷰 URL 자동 생성

### 5.5 환경 분리 (dev / staging / prod)

| 환경 | 브랜치 | 배포 대상 | Supabase 프로젝트 | 도메인 |
|------|--------|-----------|-------------------|--------|
| **dev** | `develop` | Cloudflare Preview | Supabase (dev) | `dev.gf2comps.pages.dev` |
| **staging** | `staging` | Cloudflare Preview | Supabase (staging) | `staging.gf2comps.pages.dev` |
| **prod** | `main` | Cloudflare Production | Supabase (prod) | `gf2comps.com` (커스텀 도메인) |

**환경 변수 관리:**

```
# Cloudflare Pages 환경 변수 (각 환경별 설정)
PUBLIC_SUPABASE_URL=https://<project>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...  (빌드 시에만 사용, 클라이언트 노출 금지)
```

### 5.6 CDN 전략 및 Edge 렌더링

**Cloudflare CDN 캐시 전략:**

```typescript
// src/routes/comps/[id]/+page.server.ts
export async function load({ params, locals, setHeaders }) {
  const { supabase } = locals;
  const { data: comp } = await supabase
    .from('compositions')
    .select('*, composition_slots(*, characters(*))')
    .eq('id', params.id)
    .single();

  // CDN 캐시: 5분, stale-while-revalidate 1시간
  setHeaders({
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600'
  });

  return { comp };
}
```

| 리소스 | Cache-Control | 근거 |
|--------|---------------|------|
| 정적 자산 (JS, CSS) | `max-age=31536000, immutable` | 빌드 해시 포함, 변경 불가 |
| 캐릭터 이미지 | `max-age=86400` | 하루 캐시, 업데이트 시 URL 변경 |
| 조합 목록 페이지 | `max-age=60, s-maxage=300` | 자주 변경, CDN 5분 캐시 |
| 조합 상세 페이지 | `max-age=300, stale-while-revalidate=3600` | 투표는 Realtime으로 갱신 |
| 캐릭터/티어리스트 | `max-age=1800` | 30분 캐시 |
| 통계 페이지 | `max-age=3600` | 1시간 캐시 |
| API 응답 | `no-cache, no-store` | 동적 데이터 |

---

## 6. 데이터 수집 파이프라인

### 6.1 Dimbreath/GFL2Data 활용 전략

Dimbreath/GFL2Data는 소녀전선2의 게임 데이터를 자동으로 추출하여 GitHub에 공개하는 데이터마이닝 레포지토리이다. 이 레포를 **1차 데이터 소스**로 활용한다.

**활용 데이터:**
- 캐릭터 기본 정보 (ID, 이름, 클래스, 속성, 레어리티)
- 캐릭터 스탯 데이터
- 무기 정보 (이름, 타입, 등급, 장착 가능 캐릭터)
- 스킬 데이터
- 게임 버전 정보

**접근 방식:**

```
GitHub Raw Content API를 통한 JSON 파일 직접 접근
https://raw.githubusercontent.com/Dimbreath/GFL2Data/master/<path>
```

**장점:**
- 게임 클라이언트에서 직접 추출한 정확한 데이터
- JSON 형식으로 파싱이 용이
- 게임 업데이트 시 레포가 자동으로 갱신됨
- API Rate Limit이 넉넉함 (GitHub Raw: 제한 없음에 가까움)

**주의사항:**
- 레포 구조가 변경될 수 있으므로, 파싱 로직에 에러 핸들링 필수
- 한국어 이름은 별도 매핑 테이블 필요 (데이터마이닝 레포는 주로 영문/중문)

### 6.2 gf2.mcc.wiki 크롤링 보조 전략

gf2.mcc.wiki를 **2차 보조 데이터 소스**로 활용하여, Dimbreath 레포에서 부족한 정보를 보완한다.

**보완 데이터:**
- 캐릭터 한국어 이름 매핑
- 캐릭터 초상화/전신 이미지 URL
- 스킬 설명 텍스트 (한국어)
- 무기 상세 스펙

**크롤링 방식:**

```typescript
// data-pipeline/crawl-wiki.ts
import * as cheerio from 'cheerio';

async function crawlCharacterPage(characterSlug: string) {
  const url = `https://gf2.mcc.wiki/character/${characterSlug}`;
  const response = await fetch(url);
  const html = await response.text();
  const $ = cheerio.load(html);

  return {
    nameKo: $('.character-name-ko').text().trim(),
    portraitUrl: $('.character-portrait img').attr('src'),
    skills: $('.skill-list .skill-item').map((_, el) => ({
      name: $(el).find('.skill-name').text(),
      description: $(el).find('.skill-desc').text()
    })).get()
  };
}
```

**robots.txt 준수:**
- 크롤링 전 `gf2.mcc.wiki/robots.txt` 확인 필수
- 요청 간격: 최소 2초 딜레이
- User-Agent 헤더에 봇 이름 명시
- 부하를 줄이기 위해 변경 감지 시에만 크롤링

### 6.3 스케줄러 구성

**GitHub Actions를 메인 스케줄러로 사용하는 근거:**
- Supabase Edge Functions의 cron은 제한적 (유료 플랜 필요)
- GitHub Actions는 무료 플랜에서 월 2,000분 제공
- 데이터 수집 스크립트가 Node.js 환경에서 실행되므로 호환성 우수
- 로그 및 실행 이력 관리가 용이

```yaml
# .github/workflows/data-sync.yml
name: Data Sync Pipeline
on:
  schedule:
    - cron: '0 */6 * * *'    # 6시간마다 실행
  workflow_dispatch:          # 수동 실행 가능
    inputs:
      full_sync:
        description: '전체 동기화 여부'
        type: boolean
        default: false

env:
  SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
  SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}

jobs:
  sync-character-data:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - run: pnpm install --frozen-lockfile

      # 1단계: Dimbreath/GFL2Data에서 최신 데이터 가져오기
      - name: Fetch GFL2Data
        run: pnpm run pipeline:fetch-gfl2data

      # 2단계: gf2.mcc.wiki에서 보조 데이터 크롤링
      - name: Crawl Wiki (변경분만)
        run: pnpm run pipeline:crawl-wiki

      # 3단계: 데이터 변환 및 정규화
      - name: Transform Data
        run: pnpm run pipeline:transform

      # 4단계: Supabase에 upsert
      - name: Sync to Supabase
        run: pnpm run pipeline:sync

      # 5단계: 이미지 처리 (리사이즈 + WebP 변환 + Storage 업로드)
      - name: Process Images
        run: pnpm run pipeline:images

      # 6단계: 결과 알림
      - name: Notify Result
        if: failure()
        run: |
          echo "Data sync failed at $(date)"
          # Discord Webhook 등으로 알림
```

### 6.4 데이터 갱신 파이프라인 흐름도

```
┌───────────────────────────────────────────────────────────────────┐
│                    데이터 갱신 파이프라인                            │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────┐    ┌─────────────────────────────────────────┐  │
│  │  GitHub      │    │           1단계: 데이터 수집              │  │
│  │  Actions     │───▶│                                         │  │
│  │  (6시간 주기) │    │  ┌──────────────┐  ┌─────────────────┐ │  │
│  └─────────────┘    │  │ Dimbreath/   │  │ gf2.mcc.wiki   │ │  │
│                      │  │ GFL2Data     │  │ (보조 크롤링)   │ │  │
│                      │  │ (GitHub Raw) │  │                 │ │  │
│                      │  └──────┬───────┘  └───────┬─────────┘ │  │
│                      └─────────┼──────────────────┼───────────┘  │
│                                │                  │              │
│                                ▼                  ▼              │
│                      ┌─────────────────────────────────────────┐ │
│                      │       2단계: 변경 감지 (diff)             │ │
│                      │                                         │ │
│                      │  이전 스냅샷과 비교하여 변경된 캐릭터만      │ │
│                      │  후속 처리 대상으로 선별                    │ │
│                      └────────────────┬────────────────────────┘ │
│                                       │                          │
│                                       ▼                          │
│                      ┌─────────────────────────────────────────┐ │
│                      │       3단계: 데이터 변환/정규화            │ │
│                      │                                         │ │
│                      │  - JSON → 정규화된 테이블 구조             │ │
│                      │  - 한/영/중 이름 매핑                     │ │
│                      │  - 스탯 수치 정규화                       │ │
│                      │  - 무기-캐릭터 관계 매핑                   │ │
│                      └────────────────┬────────────────────────┘ │
│                                       │                          │
│                                       ▼                          │
│                      ┌─────────────────────────────────────────┐ │
│                      │       4단계: Supabase 동기화              │ │
│                      │                                         │ │
│                      │  - characters 테이블 UPSERT              │ │
│                      │  - weapons 테이블 UPSERT                 │ │
│                      │  - character_weapons 관계 갱신            │ │
│                      │  - 버전 메타데이터 기록                    │ │
│                      └────────────────┬────────────────────────┘ │
│                                       │                          │
│                                       ▼                          │
│                      ┌─────────────────────────────────────────┐ │
│                      │       5단계: 이미지 처리                   │ │
│                      │                                         │ │
│                      │  - 원본 이미지 다운로드                    │ │
│                      │  - Sharp로 리사이즈 (256x256, 64x64)      │ │
│                      │  - WebP 변환                              │ │
│                      │  - Supabase Storage 업로드                │ │
│                      └────────────────┬────────────────────────┘ │
│                                       │                          │
│                                       ▼                          │
│                      ┌─────────────────────────────────────────┐ │
│                      │       6단계: 검증 및 알림                  │ │
│                      │                                         │ │
│                      │  - 데이터 무결성 검증                      │ │
│                      │  - 변경 로그 기록 (data_sync_logs 테이블) │ │
│                      │  - 실패 시 Discord Webhook 알림            │ │
│                      └─────────────────────────────────────────┘ │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

---

## 7. 성능 최적화 전략

### 7.1 SSR/SSG/ISR 활용 방안

SvelteKit은 ISR을 네이티브로 지원하지 않지만, Cloudflare CDN의 `stale-while-revalidate`를 활용하여 유사한 효과를 구현한다.

**SSG (Static Site Generation) 적용:**

```typescript
// src/routes/characters/+page.ts
export const prerender = true;  // 빌드 시 정적 HTML 생성

// src/routes/characters/[slug]/+page.ts
export const prerender = true;

// 사전 렌더링할 경로 목록 생성
export async function entries() {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/characters?select=slug`, {
    headers: { apikey: SUPABASE_ANON_KEY }
  });
  const characters = await response.json();
  return characters.map((c: { slug: string }) => ({ slug: c.slug }));
}
```

**SSR + CDN 캐시 (ISR 대체 패턴):**

```typescript
// src/routes/comps/[id]/+page.server.ts
export async function load({ params, locals, setHeaders }) {
  const { data: comp } = await locals.supabase
    .from('compositions')
    .select('*')
    .eq('id', params.id)
    .single();

  // Cloudflare CDN에서 5분 캐시, 백그라운드 재검증 1시간
  setHeaders({
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600'
  });

  return { comp };
}
```

**ISR 유사 동작 흐름:**
```
요청 → Cloudflare CDN 캐시 확인
  ├─ 캐시 유효 (< 5분) → 캐시된 응답 즉시 반환
  ├─ 캐시 만료, stale 범위 (5분~1시간)
  │    → 오래된 캐시 즉시 반환 + 백그라운드 재생성
  └─ 완전 만료 (> 1시간) → SSR 렌더링 후 응답 + 캐시 저장
```

### 7.2 이미지 최적화

**1) 포맷 최적화:**
- 모든 캐릭터/무기 이미지를 WebP 형식으로 변환
- 데이터 파이프라인에서 Sharp 라이브러리로 자동 변환
- 품질: 80% (시각 품질 유지 + 파일 크기 절감)

**2) 반응형 이미지:**

```svelte
<!-- src/lib/components/character/CharacterCard.svelte -->
<script lang="ts">
  let { character } = $props();
  const storageUrl = `${PUBLIC_SUPABASE_URL}/storage/v1/object/public/characters`;
</script>

<picture>
  <source
    srcset="{storageUrl}/thumbnails/{character.id}.webp"
    media="(max-width: 640px)"
  />
  <source
    srcset="{storageUrl}/portraits/{character.id}.webp"
    media="(min-width: 641px)"
  />
  <img
    src="{storageUrl}/portraits/{character.id}.webp"
    alt="{character.name_ko}"
    width="256"
    height="256"
    loading="lazy"
    decoding="async"
  />
</picture>
```

**3) 이미지 사이즈 규격:**

| 용도 | 크기 | 형식 | 용량 목표 |
|------|------|------|-----------|
| 썸네일 (카드 목록) | 64x64 | WebP | < 5KB |
| 초상화 (상세 페이지) | 256x256 | WebP | < 30KB |
| 전신 (캐릭터 상세) | 512x원본비율 | WebP | < 100KB |
| 무기 아이콘 | 80x80 | WebP | < 8KB |
| 클래스/속성 아이콘 | 32x32 | SVG | < 2KB |

**4) Lazy Loading:**

뷰포트에 진입하기 전까지 이미지 로딩을 지연시킨다. 조합 카드 목록에서 스크롤 시 점진적으로 로드된다.

### 7.3 캐싱 전략

**멀티 레이어 캐싱 아키텍처:**

```
┌─ 1계층: 브라우저 캐시 ─────────────────────┐
│  정적 자산: Cache-Control: max-age=31536000 │
│  API 응답: 캐시 안 함                        │
└─────────────────────────────────────────────┘
        │ MISS
        ▼
┌─ 2계층: Cloudflare CDN 캐시 ────────────────┐
│  SSR 페이지: s-maxage 기반 캐시              │
│  이미지: CDN 엣지 캐시 (TTL 24시간)          │
└─────────────────────────────────────────────┘
        │ MISS
        ▼
┌─ 3계층: Supabase (Origin) ──────────────────┐
│  PostgreSQL 쿼리 결과                        │
│  (pg_stat 기반 쿼리 캐싱은 PostgreSQL 내장)   │
└─────────────────────────────────────────────┘
```

**SvelteKit 데이터 캐싱:**

```typescript
// 자주 조회되는 캐릭터 목록은 서버 메모리에 캐싱
// src/lib/server/cache.ts
const cache = new Map<string, { data: unknown; expiresAt: number }>();

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry || Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCache(key: string, data: unknown, ttlMs: number) {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}
```

> 참고: Cloudflare Workers 환경에서는 인스턴스 간 메모리가 공유되지 않으므로, 인메모리 캐시는 보조 수단으로만 활용하고 CDN 캐시를 주 캐시 계층으로 사용한다.

### 7.4 SEO 전략

**1) 메타 태그 (모든 페이지):**

```typescript
// src/lib/utils/seo.ts
export function createSeoMeta(params: {
  title: string;
  description: string;
  image?: string;
  url: string;
  type?: string;
}) {
  const siteName = 'GF2 Comps - 소녀전선2 조합 공유';
  return {
    title: `${params.title} | ${siteName}`,
    description: params.description,
    openGraph: {
      title: params.title,
      description: params.description,
      image: params.image ?? '/og/default.png',
      url: params.url,
      type: params.type ?? 'website',
      siteName
    },
    twitter: {
      card: 'summary_large_image',
      title: params.title,
      description: params.description,
      image: params.image ?? '/og/default.png'
    }
  };
}
```

```svelte
<!-- src/routes/comps/[id]/+page.svelte -->
<svelte:head>
  <title>{seo.title}</title>
  <meta name="description" content={seo.description} />
  <meta property="og:title" content={seo.openGraph.title} />
  <meta property="og:description" content={seo.openGraph.description} />
  <meta property="og:image" content={seo.openGraph.image} />
  <meta property="og:url" content={seo.openGraph.url} />
  <meta property="og:type" content={seo.openGraph.type} />
  <meta name="twitter:card" content={seo.twitter.card} />
  {@html jsonLdScript}
</svelte:head>
```

**2) OG 이미지 동적 생성:**

각 조합 페이지마다 조합에 포함된 캐릭터 초상화를 조합한 OG 이미지를 자동 생성한다.

```
┌────────────────────────────────────────────────┐
│  GF2 Comps                                     │
│                                                │
│  "모의작전 최강 빙결팀"                          │
│                                                │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ │
│  │ 캐릭 │ │ 캐릭 │ │ 캐릭 │ │ 캐릭 │ │ 캐릭 │ │
│  │  1   │ │  2   │ │  3   │ │  4   │ │  5   │ │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ │
│                                                │
│  추천 145 | 조회 1,234                          │
└────────────────────────────────────────────────┘
```

**3) JSON-LD 구조화된 데이터:**

```typescript
// 조합 상세 페이지 JSON-LD
function createCompJsonLd(comp: Composition) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: comp.title,
    description: comp.description,
    author: {
      '@type': 'Person',
      name: comp.author_nickname
    },
    datePublished: comp.created_at,
    dateModified: comp.updated_at,
    interactionStatistic: [
      {
        '@type': 'InteractionCounter',
        interactionType: 'https://schema.org/LikeAction',
        userInteractionCount: comp.vote_score
      },
      {
        '@type': 'InteractionCounter',
        interactionType: 'https://schema.org/CommentAction',
        userInteractionCount: comp.comment_count
      }
    ],
    image: comp.og_image_url
  };
}
```

**4) 추가 SEO 시책:**
- `sitemap.xml` 자동 생성 (SvelteKit의 prerender + 동적 페이지 목록)
- `robots.txt` 설정 (관리자 페이지 제외)
- 캐릭터/조합 페이지 URL에 한국어 슬러그 사용 (`/characters/퀸`)
- 페이지 간 내부 링크 최적화 (캐릭터 상세 <-> 해당 캐릭터 포함 조합)

---

## 8. 보안 설계

### 8.1 Rate Limiting (비회원 스팸 방지)

비회원 참여를 허용하므로, IP 기반 Rate Limiting이 핵심 보안 요소이다.

**Rate Limit 정책:**

| 액션 | 제한 | 윈도우 | 적용 대상 |
|------|------|--------|-----------|
| 조합 등록 | 5회 | 1시간 | IP 기반 |
| 투표 | 30회 | 1시간 | IP 기반 |
| 댓글 작성 | 10회 | 1시간 | IP 기반 |
| 조합 조회 API | 100회 | 1분 | IP 기반 |
| 로그인 시도 | 10회 | 15분 | IP 기반 |
| 신고 | 5회 | 1시간 | IP 기반 |

**구현: SvelteKit hooks + Cloudflare Workers KV**

```typescript
// src/hooks.server.ts (Rate Limiting 미들웨어)
import type { Handle } from '@sveltejs/kit';

const RATE_LIMITS: Record<string, { max: number; windowSec: number }> = {
  'POST:/api/vote': { max: 30, windowSec: 3600 },
  'POST:/api/comment': { max: 10, windowSec: 3600 },
  'POST:/comps/new': { max: 5, windowSec: 3600 },
};

async function checkRateLimit(
  platform: App.Platform,
  ip: string,
  action: string
): Promise<{ allowed: boolean; remaining: number }> {
  const limit = RATE_LIMITS[action];
  if (!limit) return { allowed: true, remaining: -1 };

  const kv = platform.env.RATE_LIMIT_KV;
  const key = `rate:${action}:${ip}`;
  const current = parseInt(await kv.get(key) ?? '0');

  if (current >= limit.max) {
    return { allowed: false, remaining: 0 };
  }

  await kv.put(key, String(current + 1), {
    expirationTtl: limit.windowSec
  });

  return { allowed: true, remaining: limit.max - current - 1 };
}

export const handle: Handle = async ({ event, resolve }) => {
  // ... (Supabase 클라이언트 설정 코드 생략) ...

  // Rate Limiting 체크 (POST 요청에 대해)
  if (event.request.method === 'POST') {
    const action = `POST:${event.url.pathname}`;
    if (RATE_LIMITS[action]) {
      const ip = event.getClientAddress();
      const { allowed, remaining } = await checkRateLimit(
        event.platform!, ip, action
      );
      if (!allowed) {
        return new Response(
          JSON.stringify({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
      event.request.headers.set('X-RateLimit-Remaining', String(remaining));
    }
  }

  return resolve(event);
};
```

### 8.2 XSS/CSRF 방지

**XSS 방지:**

1. **Svelte 자동 이스케이핑**: Svelte는 기본적으로 모든 텍스트 출력을 HTML 이스케이프한다. `{@html}` 디렉티브는 사용하지 않거나, 사용 시 반드시 DOMPurify로 정제한다.

```typescript
// 조합 설명(마크다운)을 HTML로 변환 시 정제
import DOMPurify from 'dompurify';
import { marked } from 'marked';

export function renderMarkdown(raw: string): string {
  const html = marked.parse(raw);
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'h3', 'h4', 'code', 'pre'],
    ALLOWED_ATTR: []
  });
}
```

2. **Content Security Policy (CSP)**: Cloudflare Workers에서 CSP 헤더를 설정한다.

```typescript
// svelte.config.js 또는 hooks.server.ts에서 CSP 설정
const cspDirectives = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],  // Tailwind inline 스타일
  'img-src': ["'self'", 'https://*.supabase.co', 'data:'],
  'connect-src': ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co'],
  'font-src': ["'self'"],
  'frame-src': ["'none'"],
  'object-src': ["'none'"]
};
```

**CSRF 방지:**

SvelteKit은 폼 제출 시 기본적으로 CSRF 토큰 검증을 수행한다 (`csrf.checkOrigin` 기본값 `true`). 추가로:

1. **Origin 헤더 검증**: SvelteKit이 기본적으로 수행 (`checkOrigin: true`)
2. **SameSite 쿠키**: 세션 쿠키에 `SameSite=Lax` 설정 (Supabase SSR 기본값)
3. **API 엔드포인트**: JSON 요청 시 `Content-Type` 헤더 검증

```typescript
// svelte.config.js
const config = {
  kit: {
    csrf: {
      checkOrigin: true  // 기본값이지만 명시적으로 선언
    }
  }
};
```

### 8.3 RLS 기반 데이터 접근 제어

Supabase RLS를 통해 데이터 레벨에서 접근을 제어한다. (상세 정책은 3.2절 참조)

**접근 제어 매트릭스:**

| 리소스 | 비회원 (anon) | 회원 (authenticated) | 관리자 (admin) |
|--------|:---:|:---:|:---:|
| 조합 조회 | O | O | O |
| 조합 등록 | O (IP 제한) | O | O |
| 조합 수정 | X | 본인만 | O |
| 조합 삭제 | X | 본인만 | O |
| 투표 | O (IP 1회) | O (계정 1회) | O |
| 댓글 조회 | O | O | O |
| 댓글 작성 | O (IP 제한) | O | O |
| 댓글 삭제 | X | 본인만 | O |
| 프로필 조회 | O | O | O |
| 프로필 수정 | X | 본인만 | O |
| 캐릭터 데이터 수정 | X | X | O |
| 신고 처리 | X | X | O |

**Service Role Key 보호:**

`SUPABASE_SERVICE_ROLE_KEY`는 RLS를 우회할 수 있으므로, 절대로 클라이언트에 노출하지 않는다.

```typescript
// src/lib/server/supabase.ts ($lib/server 디렉토리 → 서버 전용)
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';

// 관리자 작업 전용 (데이터 파이프라인, 관리자 API)
export const supabaseAdmin = createClient(
  PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY
);
```

### 8.4 IP 기반 투표/등록 제한 구현

**IP 해싱:**

개인정보 보호를 위해 IP 주소를 직접 저장하지 않고, 솔트를 추가한 해시값을 저장한다.

```typescript
// src/lib/server/ip.ts
import { createHash } from 'crypto';
import { IP_HASH_SALT } from '$env/static/private';

export function hashIp(ip: string): string {
  return createHash('sha256')
    .update(ip + IP_HASH_SALT)
    .digest('hex');
}
```

**투표 중복 방지 DB 레벨 제약:**

```sql
-- votes 테이블: 회원은 user_id로, 비회원은 IP 해시로 중복 방지
ALTER TABLE votes ADD CONSTRAINT unique_user_vote
  UNIQUE (composition_id, user_id);

CREATE UNIQUE INDEX unique_guest_vote
  ON votes (composition_id, voter_ip_hash)
  WHERE user_id IS NULL AND voter_ip_hash IS NOT NULL;
```

**비회원 조합 등록 제한:**

```sql
-- 비회원 조합 등록 시간 제한 (같은 IP에서 10분 이내 재등록 방지)
CREATE OR REPLACE FUNCTION check_guest_comp_limit()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.author_user_id IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM compositions
      WHERE author_ip_hash = NEW.author_ip_hash
        AND created_at > NOW() - INTERVAL '10 minutes'
    ) THEN
      RAISE EXCEPTION 'Too many compositions from this IP. Please wait.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER before_insert_composition
  BEFORE INSERT ON compositions
  FOR EACH ROW EXECUTE FUNCTION check_guest_comp_limit();
```

**추가 보안 시책:**

| 시책 | 구현 방법 |
|------|----------|
| SQL Injection | Supabase 클라이언트 라이브러리 사용 (파라미터화 쿼리 자동 적용) |
| 비밀번호 해싱 (비회원) | bcrypt (salt rounds: 10) |
| 환경 변수 보호 | Cloudflare Pages 환경 변수 (암호화 저장) |
| HTTPS 강제 | Cloudflare 자동 HTTPS 리다이렉트 |
| 클릭재킹 방지 | `X-Frame-Options: DENY` 헤더 |
| 보안 헤더 | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` |

---

## 부록: 기술 스택 요약

| 영역 | 기술 | 버전/비고 |
|------|------|-----------|
| 프레임워크 | SvelteKit | Svelte 5 (Runes) |
| 언어 | TypeScript | strict 모드 |
| 스타일링 | Tailwind CSS | 다크 테마 기본 |
| 드래그&드롭 | svelte-dnd-action 또는 자체 구현 | 터치 지원 |
| BaaS | Supabase | PostgreSQL, Auth, Storage, Realtime |
| 호스팅 | Cloudflare Pages | adapter-cloudflare |
| CI/CD | GitHub Actions + Cloudflare Pages | 자동 배포 |
| 데이터 수집 | GitHub Actions + Node.js 스크립트 | 6시간 주기 |
| 이미지 처리 | Sharp | WebP 변환 |
| 마크다운 | marked + DOMPurify | 조합 설명 렌더링 |
| 테스트 | Vitest + Playwright | 단위 + E2E |
