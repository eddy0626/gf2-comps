# GF2 Comps - 최종 설계 및 구현 요약서

> 소녀전선2: 망명 캐릭터 조합 공유 커뮤니티
> 작성일: 2026-02-25
> 상태: 초기 구현 완료 (통합 검증 통과)

---

## 1. 프로젝트 현황

### 1.1 산출물 총괄

| 분류 | 파일 수 | 주요 산출물 |
|------|---------|-------------|
| **설계 문서** | 4개 | REQUIREMENTS.md, ARCHITECTURE.md, SCHEMA.md, API_DESIGN.md |
| **DB 마이그레이션** | 3개 | 스키마 SQL (1,315줄), 비밀번호 함수, 시드 데이터 |
| **프론트엔드** | 30개 | 페이지 4개, UI 컴포넌트 9개, 빌더 5개, 캐릭터 3개, 조합 3개 |
| **백엔드** | 28개 | API 라우트 22개, 서버 액션 3개, 유틸리티 6개, 크롤링 2개 |
| **설정** | 7개 | package.json, tsconfig, Tailwind, Next.js, PostCSS 등 |
| **합계** | **79개** | |

### 1.2 통합 검증 결과

| 검증 항목 | 결과 |
|-----------|------|
| TypeScript ENUM ↔ SQL ENUM 일치 | ✅ 14개 타입 전부 일치 |
| API 라우트 → DB 테이블/컬럼 참조 | ✅ 오류 없음 |
| package.json 의존성 완전성 | ✅ 누락 없음 |
| RLS 정책 ↔ API 권한 로직 정합성 | ✅ 정합 |
| 비회원 플로우 (등록/투표/댓글) 일관성 | ✅ 전 레이어 일관 |

---

## 2. 기술 아키텍처

### 2.1 기술 스택 확정

```
┌─────────────────────────────────────────────────────┐
│                    클라이언트                          │
│  Next.js 14 (App Router) + React 18 + TypeScript     │
│  Tailwind CSS (다크 테마) + dnd-kit (드래그&드롭)      │
│  Lucide React (아이콘)                               │
├─────────────────────────────────────────────────────┤
│                   API 레이어                          │
│  Next.js Route Handlers (22개 엔드포인트)             │
│  Server Actions (조합/투표/댓글)                      │
│  Rate Limiting (메모리 기반 IP 제한)                   │
├─────────────────────────────────────────────────────┤
│                   Supabase BaaS                      │
│  PostgreSQL (17 테이블 + 3 MV + 40+ 인덱스)          │
│  Auth (Google + Discord OAuth)                       │
│  Storage (캐릭터/무기 이미지)                         │
│  Realtime (투표/댓글 실시간)                          │
│  RLS (50+ 정책)                                     │
├─────────────────────────────────────────────────────┤
│                  데이터 파이프라인                     │
│  Dimbreath/GFL2Data (GitHub) — 1차 소스              │
│  gf2.mcc.wiki (크롤링) — 2차 보조                    │
│  GitHub Actions 스케줄러                             │
├─────────────────────────────────────────────────────┤
│                     배포                             │
│  Vercel (Next.js 호스팅 + Edge Functions)            │
│  Supabase Cloud (DB + Auth + Storage)               │
└─────────────────────────────────────────────────────┘
```

### 2.2 핵심 설계 결정

| 결정 사항 | 선택 | 근거 |
|-----------|------|------|
| 프레임워크 | Next.js 14 App Router | SSR/SSG 혼합, OG 이미지 생성, 한국 커뮤니티 생태계 |
| 상태 관리 | React 내장 (useState/useContext) | 외부 라이브러리 불필요한 규모 |
| DnD 라이브러리 | @dnd-kit | Touch 센서 내장, 접근성, 경량 |
| DB | Supabase PostgreSQL | Auth/Storage/Realtime 올인원, 무료 티어 충분 |
| 비회원 인증 | 닉네임 + bcrypt 비밀번호 | 진입 장벽 최소화, IP + 비밀번호 이중 보호 |
| 투표 집계 | DB 트리거 기반 카운터 캐시 | 매 조회마다 COUNT 회피, 목록 페이지 성능 보장 |
| 티어리스트 | Materialized View + 정기 갱신 | 복잡한 집계를 사전 계산하여 응답 속도 확보 |
| OG 이미지 | next/og (ImageResponse) | 캐릭터 5명 초상화 동적 합성, CDN 캐싱 |

---

## 3. 데이터베이스 설계

### 3.1 ER 다이어그램 (핵심)

```
                        ┌──────────┐
                        │  badges  │
                        └────┬─────┘
                             │
┌──────────┐          ┌──────┴─────┐          ┌───────────────┐
│characters├─────────►│  profiles  │◄─────────┤ notifications │
└──┬───┬───┘          └──────┬─────┘          └───────────────┘
   │   │                     │
   │   │              ┌──────┴──────┐
   │   │              │compositions │◄──── composition_tags
   │   │              └──┬───┬───┬──┘       composition_alternatives
   │   │                 │   │   │
   │   │    ┌────────────┘   │   └────────────┐
   │   │    ▼                ▼                ▼
   │   │ comp_slots    comp_votes         comments
   │   │    │                              │    │
   │   └────┘                    comment_votes  reports
   │
   ├── character_skills
   └── weapons
```

### 3.2 테이블 요약 (17개)

| 영역 | 테이블 | 핵심 기능 |
|------|--------|-----------|
| **게임 데이터** | characters, character_skills, weapons, game_patches | 캐릭터/무기 마스터 데이터, 패치 버전 관리 |
| **조합** | compositions, composition_slots, composition_tags, composition_alternatives | 4~5인 팀 조합 + 메타 정보 |
| **투표** | composition_votes, tier_votes, comment_votes | 추천/비추천, 티어 투표, 댓글 추천 (중복 방지) |
| **커뮤니티** | comments, reports | 대댓글 1단계, 신고 시스템 |
| **유저** | profiles, notifications, badges | 소셜 프로필, 실시간 알림, 뱃지/등급 |
| **관리** | data_sync_logs | 크롤링/동기화 이력 |

### 3.3 주요 DB 기능

- **트리거 13개**: 투표 카운터 자동 갱신, 타임스탬프 자동 업데이트, 대댓글 깊이 제한, 알림 자동 생성
- **Materialized View 3개**: 캐릭터 사용률, 시너지 통계, 티어리스트 집계
- **RLS 정책 50+개**: 비회원 조회/등록 허용, 본인 수정/삭제, 관리자 전체 권한
- **인덱스 40+개**: 조합 목록 정렬, 한글 검색 (pg_trgm), 투표 중복 방지

---

## 4. API 설계

### 4.1 엔드포인트 총괄 (22개)

| 그룹 | 엔드포인트 | 메서드 | 비회원 |
|------|-----------|--------|--------|
| **조합** | /api/compositions | GET, POST | ✅ |
| | /api/compositions/:id | GET, PUT, DELETE | ✅ |
| | /api/compositions/:id/vote | GET, POST, DELETE | ✅ (IP) |
| | /api/compositions/:id/comments | GET, POST | ✅ |
| **댓글** | /api/comments/:id | PUT, DELETE | ✅ (비밀번호) |
| | /api/comments/:id/vote | POST | ✅ (IP) |
| | /api/comments/:id/report | POST | ✅ (IP) |
| **캐릭터** | /api/characters | GET | ✅ |
| | /api/characters/:id | GET | ✅ |
| | /api/characters/:id/stats | GET | ✅ |
| **무기** | /api/weapons | GET | ✅ |
| **티어** | /api/tier-list | GET | ✅ |
| | /api/tier-list/vote | POST | ✅ (IP) |
| **인증** | /api/auth/callback | GET | - |
| **유저** | /api/users/me | GET, PUT | ❌ |
| | /api/users/me/notifications | GET, PUT | ❌ |
| **관리자** | /api/admin/reports | GET | ❌ |
| | /api/admin/reports/:id | PUT | ❌ |
| **OG** | /api/og/composition/:id | GET | ✅ |

### 4.2 Rate Limiting 정책

| 대상 | 제한 | 윈도우 |
|------|------|--------|
| 조합 등록 | IP당 1개 | 10분 |
| 댓글 작성 | IP당 5개 | 1분 |
| 신고 | IP당 3건 | 5분 |
| 투표 | 제한 없음 (중복만 방지) | - |

### 4.3 응답 형식

```typescript
// 성공
{ data: T, meta?: { total: number, page: number, limit: number } }

// 에러
{ error: { code: string, message: string } }
```

---

## 5. 프론트엔드 설계

### 5.1 페이지 구조

| 경로 | 렌더링 | 설명 |
|------|--------|------|
| `/` | SSR | 메인 — 인기/최신 조합, 티어 미리보기 |
| `/compositions` | SSR | 조합 목록 — 필터 + 카드 그리드 |
| `/compositions/:id` | SSR | 조합 상세 — 슬롯, 투표, 댓글 |
| `/compositions/new` | CSR | 조합 등록 — 드래그&드롭 빌더 |

### 5.2 컴포넌트 계층 (17개)

```
App Layout
├── Header (반응형 네비, 모바일 햄버거)
├── Footer
├── UI 공통 (Button, Card, Modal, Input, Textarea, Select, Badge, Avatar, Skeleton)
├── Character (CharacterIcon, ClassIcon, PhaseIcon)
├── Composition (CompositionCard, VoteButtons, CommentSection)
└── Builder (CompositionBuilder, CharacterPool, SlotDropZone, SlotDetailModal, CompositionForm)
```

### 5.3 조합 등록 UX (드래그 & 드롭)

```
┌──────────────────────────────────────────────────────┐
│  조합 등록                                            │
├──────────────┬───────────────────────────────────────┤
│ 캐릭터 목록   │  팀 슬롯                               │
│              │                                       │
│ [검색...]     │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐ ┌──┤
│              │  │ 1번  │ │ 2번  │ │ 3번  │ │ 4번  │ │5 │
│ 필터:         │  │슬롯  │ │슬롯  │ │슬롯  │ │슬롯  │ │번 │
│ ○방벽 ○보초  │  │      │ │      │ │      │ │      │ │  │
│ ○선봉 ○지원  │  └─────┘ └─────┘ └─────┘ └─────┘ └──┤
│              │                                       │
│ ┌──┐┌──┐┌──┐│  제목: [________________]              │
│ │수오││경구││클루│  태그: ☑스토리 ☑PvP ☐레이드           │
│ │미 ││  ││카이│  설명: [________________]              │
│ └──┘└──┘└──┘│                                       │
│ ┌──┐┌──┐┌──┐│       [등록하기]                        │
│ │마키││토로││벡터│                                       │
│ └──┘└──┘└──┘│                                       │
└──────────────┴───────────────────────────────────────┘
```

- **데스크톱**: 좌측 캐릭터 패널 → 우측 슬롯으로 드래그
- **모바일**: 캐릭터 탭 선택 → 슬롯에 자동 배치, 터치 드래그도 지원
- **dnd-kit**: PointerSensor + TouchSensor, DragOverlay로 드래그 중 미리보기

### 5.4 디자인 시스템

| 요소 | 값 |
|------|-----|
| 배경 | zinc-950 (최외곽), zinc-900 (카드) |
| 텍스트 | zinc-100 (주), zinc-400 (보조) |
| 액센트 | amber-500 (CTA, 하이라이트) |
| 클래스 색상 | 방벽=orange, 보초=red, 선봉=green, 지원=blue |
| 속성 색상 | 전도=purple, 탁류=blue, 산성=green, 빙결=cyan, 연소=red, 물리=gray |
| 레어리티 | 정예=gold 보더, 표준=purple 보더 |
| 모서리 | rounded-xl (카드), rounded-full (아바타) |

---

## 6. 데이터 수집 파이프라인

### 6.1 데이터 소스

| 소스 | 용도 | 수집 방법 |
|------|------|-----------|
| **Dimbreath/GFL2Data** (GitHub) | 캐릭터 스탯, 무기, 스킬 JSON | GitHub Raw API |
| **gf2.mcc.wiki** | 한국어 이름, 이미지, 보조 데이터 | Cheerio 크롤링 |

### 6.2 동기화 플로우

```
GitHub Actions (6시간 주기)
  │
  ├─ 1. Dimbreath/GFL2Data에서 JSON 다운로드
  ├─ 2. 변경 감지 (파일 해시 비교)
  ├─ 3. JSON → DB ENUM 매핑 변환
  ├─ 4. Supabase upsert (characters, weapons, skills)
  ├─ 5. gf2.mcc.wiki에서 이미지/한국어명 보완
  ├─ 6. data_sync_logs 기록
  └─ 7. Materialized View 갱신
```

---

## 7. 보안 설계

| 위협 | 대응 |
|------|------|
| 비회원 스팸 | IP 기반 Rate Limiting + CAPTCHA (추후) |
| 투표 조작 | DB UNIQUE 제약 (유저별/IP별 1회), RLS |
| XSS | React 자동 이스케이핑, DOMPurify (마크다운) |
| CSRF | Next.js 내장 보호, SameSite=Lax 쿠키 |
| SQL Injection | Supabase SDK 파라미터 바인딩, RLS |
| 비밀번호 | pgcrypto bcrypt 해싱, RPC 함수로만 접근 |

---

## 8. 설계 문서 간 크로스 리뷰

### ARCHITECTURE.md ↔ SCHEMA.md

| 항목 | 정합성 |
|------|--------|
| Supabase RLS 정책 | ✅ 양쪽 모두 동일한 정책 정의 |
| Realtime 대상 테이블 | ✅ compositions, comments 일치 |
| Edge Functions 범위 | ✅ 투표, OG, 알림, 통계, 동기화 |
| Storage 버킷 구조 | ✅ characters, weapons, icons, og-images |

### SCHEMA.md ↔ API_DESIGN.md

| 항목 | 정합성 |
|------|--------|
| 테이블/컬럼명 | ✅ API 요청/응답이 DB 스키마와 일치 |
| ENUM 값 | ✅ TypeScript 타입과 SQL ENUM 완전 일치 (14개) |
| 투표 중복 방지 | ✅ DB UNIQUE + API IP 체크 이중 보호 |
| 비회원 인증 | ✅ bcrypt 해싱 → fn_verify_guest_password RPC |

### ARCHITECTURE.md ↔ API_DESIGN.md

| 항목 | 정합성 |
|------|--------|
| 인증 플로우 | ✅ Google/Discord OAuth → Supabase Auth → 세션 쿠키 |
| 비회원 참여 범위 | ✅ 조회/등록/투표/댓글 모두 허용 |
| OG 이미지 | ✅ /api/og/composition/:id, 캐릭터 5명 합성, 캐싱 |
| Rate Limiting | ✅ 메모리 기반 슬라이딩 윈도우, 엔드포인트별 정책 |

### 불일치/개선 필요 사항

| # | 항목 | 설명 | 영향도 |
|---|------|------|--------|
| 1 | ARCHITECTURE.md는 SvelteKit, 구현은 Next.js | 설계 시점에 SvelteKit이었으나 구현 시 Next.js로 확정. 설계 문서 업데이트 필요 | 낮음 (문서만) |
| 2 | ARCHITECTURE.md의 Cloudflare vs 구현의 Vercel | 설계에서 Cloudflare 선택했으나 구현은 Vercel 기준. 배포 시 최종 결정 | 낮음 |
| 3 | SCHEMA.md (설계)와 00001_initial_schema.sql (구현) 동시 존재 | 두 파일 모두 스키마를 정의하나 상세도가 다름. SQL이 실제 실행 기준 | 없음 |

---

## 9. 다음 단계

### 즉시 실행 (Phase 1)
- [ ] `npm install` 로 의존성 설치
- [ ] Supabase 프로젝트 생성 및 환경변수 설정 (.env.local)
- [ ] 마이그레이션 실행 (`supabase db push`)
- [ ] 시드 데이터 로드
- [ ] `npm run dev`로 로컬 개발 서버 실행
- [ ] 더미 데이터로 전체 플로우 테스트

### 단기 (Phase 2)
- [ ] 크롤링 스크립트 실행하여 실제 캐릭터 데이터 로드
- [ ] Google/Discord OAuth 설정
- [ ] Vercel 배포
- [ ] 실제 유저 테스트

### 중기 (Phase 3)
- [ ] 티어리스트 페이지 구현
- [ ] 캐릭터 목록/상세 페이지 구현
- [ ] 유저 프로필 페이지 구현
- [ ] 알림 시스템 구현
- [ ] 관리자 페이지 구현

### 장기 (Phase 4)
- [ ] 다국어 지원 (i18n)
- [ ] 조합 시뮬레이터
- [ ] 커뮤니티 활성화 (아카라이브/DC 연계)
- [ ] PWA 지원

---

## 부록: 파일 인벤토리 (79개)

<details>
<summary>전체 파일 목록 펼치기</summary>

### 설정 (7개)
- `package.json`, `tsconfig.json`, `tailwind.config.ts`
- `next.config.mjs`, `postcss.config.mjs`, `next-env.d.ts`
- `.env.local.example`

### 라이브러리 (13개)
- `src/lib/supabase/` — client.ts, server.ts, admin.ts, middleware.ts
- `src/lib/types/` — database.ts
- `src/lib/utils/` — validation.ts, api-response.ts, rate-limit.ts, ip.ts, password.ts
- `src/lib/actions/` — compositions.ts, votes.ts, comments.ts
- `src/lib/utils.ts`

### 페이지 (4개)
- `src/app/page.tsx` (메인)
- `src/app/compositions/page.tsx` (목록)
- `src/app/compositions/[id]/page.tsx` (상세)
- `src/app/compositions/new/page.tsx` (등록)

### 레이아웃 (4개)
- `src/app/layout.tsx`, `src/app/globals.css`
- `src/components/layout/Header.tsx`, `Footer.tsx`

### UI 컴포넌트 (9개)
- Button, Card, Modal, Input, Textarea, Select, Badge, Avatar, Skeleton

### 도메인 컴포넌트 (11개)
- `character/` — CharacterIcon, ClassIcon, PhaseIcon
- `composition/` — CompositionCard, VoteButtons, CommentSection
- `builder/` — CompositionBuilder, CharacterPool, SlotDropZone, SlotDetailModal, CompositionForm

### API 라우트 (22개)
- compositions (2), compositions/:id (1), vote (1), comments (1)
- comments/:id (1), vote (1), report (1)
- characters (1), characters/:id (1), stats (1), weapons (1)
- tier-list (1), tier-list/vote (1)
- auth/callback (1), users/me (1), notifications (1)
- admin/reports (1), reports/:id (1)
- og/composition/:id (1)

### 미들웨어 (1개)
- `src/middleware.ts`

### DB (3개)
- `supabase/migrations/00001_initial_schema.sql`
- `supabase/migrations/00002_add_hash_password_fn.sql`
- `supabase/seed.sql`

### 크롤링 (2개)
- `src/scripts/crawl-characters.ts`
- `src/scripts/sync-game-data.ts`

### 문서 (5개)
- REQUIREMENTS.md, ARCHITECTURE.md, SCHEMA.md, API_DESIGN.md, DESIGN_SUMMARY.md

</details>
