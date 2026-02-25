-- ============================================================================
-- GF2 Comps - 소녀전선2 캐릭터 조합 공유 커뮤니티
-- 초기 스키마 마이그레이션
-- 작성일: 2026-02-25
-- 설명: 전체 데이터베이스 스키마, ENUM, 인덱스, RLS, 트리거, Materialized View
-- ============================================================================

-- ============================================================================
-- 0. 확장 기능 활성화
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";      -- UUID 생성
CREATE EXTENSION IF NOT EXISTS "pgcrypto";        -- 비밀번호 해싱 (비회원용)
CREATE EXTENSION IF NOT EXISTS "pg_trgm";         -- 트라이그램 기반 텍스트 검색

-- ============================================================================
-- 1. ENUM 타입 정의
-- ============================================================================

-- 캐릭터 클래스 (4개 클래스)
CREATE TYPE character_class AS ENUM (
  'bulwark',    -- 방벽/탱커
  'sentinel',   -- 보초/딜러
  'vanguard',   -- 선봉/척후
  'support'     -- 지원
);

-- 캐릭터 위상 속성 (6개 속성)
CREATE TYPE phase_type AS ENUM (
  'electric',   -- 전도
  'hydro',      -- 탁류
  'corrosion',  -- 산성
  'freeze',     -- 빙결
  'burn',       -- 연소
  'physical'    -- 물리
);

-- 캐릭터 레어리티
CREATE TYPE rarity_type AS ENUM (
  'elite',      -- 정예 (SSR)
  'standard'    -- 표준 (SR)
);

-- 조합 콘텐츠 태그
CREATE TYPE content_tag AS ENUM (
  'story',        -- 스토리 전역
  'supply',       -- 보급작전
  'simulation',   -- 모의작전
  'pvp',          -- PvP
  'guild_raid',   -- 길드 레이드
  'event'         -- 이벤트 콘텐츠
);

-- 투표 타입 (추천/비추천)
CREATE TYPE vote_type AS ENUM (
  'up',
  'down'
);

-- 티어 등급
CREATE TYPE tier_grade AS ENUM (
  'S', 'A', 'B', 'C', 'D'
);

-- 신고 대상 타입
CREATE TYPE report_target_type AS ENUM (
  'composition',
  'comment'
);

-- 신고 처리 상태
CREATE TYPE report_status AS ENUM (
  'pending',    -- 대기
  'resolved',   -- 처리 완료
  'dismissed'   -- 기각
);

-- 알림 타입
CREATE TYPE notification_type AS ENUM (
  'comment',    -- 댓글 알림
  'upvote',     -- 추천 알림
  'system'      -- 시스템 알림
);

-- 관련 엔티티 타입 (알림용)
CREATE TYPE entity_type AS ENUM (
  'composition',
  'comment',
  'character'
);

-- 스킬 타입
CREATE TYPE skill_type AS ENUM (
  'active',       -- 액티브 스킬
  'passive',      -- 패시브 스킬
  'ultimate',     -- 궁극기
  'neural'        -- 신경 스킬
);

-- 데이터 동기화 상태
CREATE TYPE sync_status AS ENUM (
  'running',
  'success',
  'failed'
);

-- 뱃지 조건 타입
CREATE TYPE badge_condition_type AS ENUM (
  'total_compositions',       -- 총 조합 등록 수
  'total_upvotes_received',   -- 총 추천 받은 수
  'total_comments',           -- 총 댓글 수
  'first_composition',        -- 첫 조합 등록
  'tier_voter',               -- 티어 투표 참여
  'activity_streak'           -- 연속 활동일
);

-- 활동 등급
CREATE TYPE activity_level AS ENUM (
  'newcomer',     -- 신입
  'active',       -- 활동중
  'veteran',      -- 베테랑
  'expert',       -- 전문가
  'legend'        -- 레전드
);

-- ============================================================================
-- 2. 테이블 생성
-- ============================================================================

-- --------------------------------------------------------------------------
-- 2.1 게임 패치 정보
-- --------------------------------------------------------------------------
CREATE TABLE game_patches (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  version       VARCHAR(20) NOT NULL UNIQUE,          -- 예: "1.0.0", "1.1.0"
  name          VARCHAR(100),                         -- 패치 이름
  release_date  DATE NOT NULL,
  is_current    BOOLEAN NOT NULL DEFAULT false,       -- 현재 패치 여부 (하나만 true)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 현재 패치는 하나만 존재하도록 partial unique index
CREATE UNIQUE INDEX idx_game_patches_current
  ON game_patches (is_current) WHERE is_current = true;

-- --------------------------------------------------------------------------
-- 2.2 캐릭터 데이터
-- --------------------------------------------------------------------------
CREATE TABLE characters (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name_ko         VARCHAR(50) NOT NULL,               -- 한국어 이름
  name_en         VARCHAR(50),                        -- 영어 이름
  name_cn         VARCHAR(50),                        -- 중국어 이름
  class           character_class NOT NULL,            -- 클래스
  phase_type      phase_type NOT NULL,                 -- 위상 속성
  rarity          rarity_type NOT NULL,                -- 레어리티
  stats           JSONB DEFAULT '{}'::jsonb,           -- 상세 스탯 (HP, ATK, DEF 등)
  image_url       TEXT,                                -- 전신 이미지 URL
  thumbnail_url   TEXT,                                -- 썸네일 이미지 URL
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 캐릭터 이름 검색용 인덱스
CREATE INDEX idx_characters_name_ko ON characters (name_ko);
CREATE INDEX idx_characters_name_en ON characters (name_en);
CREATE INDEX idx_characters_class ON characters (class);
CREATE INDEX idx_characters_phase ON characters (phase_type);
CREATE INDEX idx_characters_rarity ON characters (rarity);
-- 트라이그램 인덱스 (부분 문자열 검색)
CREATE INDEX idx_characters_name_ko_trgm ON characters USING gin (name_ko gin_trgm_ops);

-- --------------------------------------------------------------------------
-- 2.3 캐릭터 스킬
-- --------------------------------------------------------------------------
CREATE TABLE character_skills (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  character_id    UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  name            VARCHAR(100) NOT NULL,               -- 스킬 이름
  description     TEXT,                                -- 스킬 설명
  skill_type      skill_type NOT NULL,                 -- 스킬 유형
  icon_url        TEXT,                                -- 스킬 아이콘 URL
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_character_skills_char ON character_skills (character_id);

-- --------------------------------------------------------------------------
-- 2.4 무기 데이터
-- --------------------------------------------------------------------------
CREATE TABLE weapons (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name_ko         VARCHAR(100) NOT NULL,               -- 한국어 이름
  name_en         VARCHAR(100),                        -- 영어 이름
  type            VARCHAR(50) NOT NULL,                -- 무기 타입 (소총, 권총, 산탄총 등)
  rarity          rarity_type NOT NULL,                -- 레어리티
  stats           JSONB DEFAULT '{}'::jsonb,           -- 무기 스탯
  image_url       TEXT,                                -- 무기 이미지 URL
  character_id    UUID REFERENCES characters(id)
                    ON DELETE SET NULL,                 -- 전용 캐릭터 (nullable)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_weapons_type ON weapons (type);
CREATE INDEX idx_weapons_rarity ON weapons (rarity);
CREATE INDEX idx_weapons_character ON weapons (character_id);
CREATE INDEX idx_weapons_name_ko_trgm ON weapons USING gin (name_ko gin_trgm_ops);

-- --------------------------------------------------------------------------
-- 2.5 유저 프로필
-- --------------------------------------------------------------------------
CREATE TABLE profiles (
  id                      UUID PRIMARY KEY
                            REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname                VARCHAR(30) NOT NULL,
  avatar_url              TEXT,                          -- 프로필 이미지 URL
  badge_ids               UUID[] DEFAULT '{}',           -- 획득한 뱃지 ID 배열
  total_compositions      INTEGER NOT NULL DEFAULT 0,    -- 총 등록 조합 수
  total_upvotes_received  INTEGER NOT NULL DEFAULT 0,    -- 총 받은 추천 수
  activity_level          activity_level NOT NULL
                            DEFAULT 'newcomer',          -- 활동 등급
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_nickname ON profiles (nickname);
CREATE INDEX idx_profiles_activity ON profiles (activity_level);

-- --------------------------------------------------------------------------
-- 2.6 뱃지 (게이미피케이션)
-- --------------------------------------------------------------------------
CREATE TABLE badges (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name              VARCHAR(50) NOT NULL,               -- 뱃지 이름
  description       TEXT,                               -- 뱃지 설명
  icon_url          TEXT,                               -- 뱃지 아이콘 URL
  condition_type    badge_condition_type NOT NULL,       -- 달성 조건 유형
  condition_value   INTEGER NOT NULL DEFAULT 1,          -- 달성 조건 값 (예: 10개 조합)
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- --------------------------------------------------------------------------
-- 2.7 조합 (Composition)
-- --------------------------------------------------------------------------
CREATE TABLE compositions (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title                 VARCHAR(200) NOT NULL,           -- 조합 제목
  description           TEXT,                            -- 조합 설명 (마크다운)
  author_user_id        UUID REFERENCES auth.users(id)
                          ON DELETE SET NULL,             -- 회원 작성자 (nullable)
  author_nickname       VARCHAR(30),                     -- 비회원 닉네임
  author_password_hash  TEXT,                            -- 비회원 비밀번호 해시
  view_count            INTEGER NOT NULL DEFAULT 0,      -- 조회수
  upvote_count          INTEGER NOT NULL DEFAULT 0,      -- 추천 수
  downvote_count        INTEGER NOT NULL DEFAULT 0,      -- 비추천 수
  patch_version         VARCHAR(20),                     -- 작성 당시 패치 버전
  is_hidden             BOOLEAN NOT NULL DEFAULT false,  -- 숨김 처리 여부
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 비회원 등록 시 닉네임/비밀번호 필수 확인
  CONSTRAINT chk_author CHECK (
    author_user_id IS NOT NULL
    OR (author_nickname IS NOT NULL AND author_password_hash IS NOT NULL)
  )
);

-- 조합 목록 조회 주요 인덱스 (정렬용)
CREATE INDEX idx_compositions_created ON compositions (created_at DESC)
  WHERE is_hidden = false;
CREATE INDEX idx_compositions_upvote ON compositions (upvote_count DESC, created_at DESC)
  WHERE is_hidden = false;
CREATE INDEX idx_compositions_view ON compositions (view_count DESC, created_at DESC)
  WHERE is_hidden = false;
CREATE INDEX idx_compositions_author ON compositions (author_user_id)
  WHERE author_user_id IS NOT NULL;
CREATE INDEX idx_compositions_patch ON compositions (patch_version);

-- --------------------------------------------------------------------------
-- 2.8 조합 슬롯 (캐릭터 배치)
-- --------------------------------------------------------------------------
CREATE TABLE composition_slots (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  composition_id    UUID NOT NULL REFERENCES compositions(id) ON DELETE CASCADE,
  slot_order        SMALLINT NOT NULL CHECK (slot_order BETWEEN 1 AND 5),
  character_id      UUID NOT NULL REFERENCES characters(id) ON DELETE RESTRICT,
  weapon_id         UUID REFERENCES weapons(id) ON DELETE SET NULL,
  role_note         TEXT,                               -- 운용법 메모

  -- 하나의 조합에서 같은 슬롯 번호 중복 방지
  UNIQUE (composition_id, slot_order)
);

CREATE INDEX idx_comp_slots_composition ON composition_slots (composition_id);
CREATE INDEX idx_comp_slots_character ON composition_slots (character_id);

-- --------------------------------------------------------------------------
-- 2.9 조합 태그 (콘텐츠 태그)
-- --------------------------------------------------------------------------
CREATE TABLE composition_tags (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  composition_id    UUID NOT NULL REFERENCES compositions(id) ON DELETE CASCADE,
  tag               content_tag NOT NULL,

  -- 같은 조합에 같은 태그 중복 방지
  UNIQUE (composition_id, tag)
);

CREATE INDEX idx_comp_tags_tag ON composition_tags (tag);
CREATE INDEX idx_comp_tags_composition ON composition_tags (composition_id);

-- --------------------------------------------------------------------------
-- 2.10 대체 캐릭터
-- --------------------------------------------------------------------------
CREATE TABLE composition_alternatives (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  composition_id    UUID NOT NULL REFERENCES compositions(id) ON DELETE CASCADE,
  slot_order        SMALLINT NOT NULL CHECK (slot_order BETWEEN 1 AND 5),
  character_id      UUID NOT NULL REFERENCES characters(id) ON DELETE RESTRICT,
  note              TEXT                                -- 대체 사유 메모
);

CREATE INDEX idx_comp_alt_composition ON composition_alternatives (composition_id);
CREATE INDEX idx_comp_alt_character ON composition_alternatives (character_id);

-- --------------------------------------------------------------------------
-- 2.11 조합 투표
-- --------------------------------------------------------------------------
CREATE TABLE composition_votes (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  composition_id    UUID NOT NULL REFERENCES compositions(id) ON DELETE CASCADE,
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  voter_ip          INET,                               -- 비회원 IP
  vote_type         vote_type NOT NULL,                  -- 추천/비추천
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 회원: 조합당 1회 투표
  CONSTRAINT uq_comp_vote_user UNIQUE (composition_id, user_id),

  -- 회원 또는 IP 중 하나 필수
  CONSTRAINT chk_voter CHECK (
    user_id IS NOT NULL OR voter_ip IS NOT NULL
  )
);

-- 비회원 IP 기반 중복 방지 (user_id가 NULL인 경우에만)
CREATE UNIQUE INDEX idx_comp_vote_ip
  ON composition_votes (composition_id, voter_ip)
  WHERE user_id IS NULL AND voter_ip IS NOT NULL;

CREATE INDEX idx_comp_votes_composition ON composition_votes (composition_id);
CREATE INDEX idx_comp_votes_user ON composition_votes (user_id) WHERE user_id IS NOT NULL;

-- --------------------------------------------------------------------------
-- 2.12 캐릭터 티어 투표
-- --------------------------------------------------------------------------
CREATE TABLE tier_votes (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  character_id      UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  content_type      content_tag NOT NULL,               -- 콘텐츠별 티어
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  voter_ip          INET,
  tier              tier_grade NOT NULL,                 -- S/A/B/C/D
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 회원: 캐릭터+콘텐츠 조합당 1회 투표
  CONSTRAINT uq_tier_vote_user UNIQUE (character_id, content_type, user_id),

  -- 회원 또는 IP 중 하나 필수
  CONSTRAINT chk_tier_voter CHECK (
    user_id IS NOT NULL OR voter_ip IS NOT NULL
  )
);

-- 비회원 IP 기반 중복 방지
CREATE UNIQUE INDEX idx_tier_vote_ip
  ON tier_votes (character_id, content_type, voter_ip)
  WHERE user_id IS NULL AND voter_ip IS NOT NULL;

CREATE INDEX idx_tier_votes_character ON tier_votes (character_id);
CREATE INDEX idx_tier_votes_content ON tier_votes (content_type);

-- --------------------------------------------------------------------------
-- 2.13 댓글
-- --------------------------------------------------------------------------
CREATE TABLE comments (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  composition_id        UUID NOT NULL REFERENCES compositions(id) ON DELETE CASCADE,
  parent_id             UUID REFERENCES comments(id) ON DELETE CASCADE,  -- 대댓글 (1단계)
  user_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_nickname       VARCHAR(30),                     -- 비회원 닉네임
  author_password_hash  TEXT,                            -- 비회원 비밀번호 해시
  content               TEXT NOT NULL,                   -- 댓글 내용
  upvote_count          INTEGER NOT NULL DEFAULT 0,      -- 추천 수
  is_hidden             BOOLEAN NOT NULL DEFAULT false,  -- 숨김 처리
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 비회원 댓글 시 닉네임/비밀번호 필수
  CONSTRAINT chk_comment_author CHECK (
    user_id IS NOT NULL
    OR (author_nickname IS NOT NULL AND author_password_hash IS NOT NULL)
  ),

  -- 대댓글은 1단계만 허용 (parent의 parent가 NULL이어야 함)
  -- 이 제약은 트리거로 검증
  CONSTRAINT chk_parent_depth CHECK (
    parent_id IS NULL OR parent_id != id
  )
);

CREATE INDEX idx_comments_composition ON comments (composition_id, created_at);
CREATE INDEX idx_comments_parent ON comments (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_comments_user ON comments (user_id) WHERE user_id IS NOT NULL;

-- --------------------------------------------------------------------------
-- 2.14 댓글 투표
-- --------------------------------------------------------------------------
CREATE TABLE comment_votes (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  comment_id    UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  voter_ip      INET,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- 회원: 댓글당 1회 추천
  CONSTRAINT uq_comment_vote_user UNIQUE (comment_id, user_id),

  -- 회원 또는 IP 중 하나 필수
  CONSTRAINT chk_comment_voter CHECK (
    user_id IS NOT NULL OR voter_ip IS NOT NULL
  )
);

-- 비회원 IP 기반 중복 방지
CREATE UNIQUE INDEX idx_comment_vote_ip
  ON comment_votes (comment_id, voter_ip)
  WHERE user_id IS NULL AND voter_ip IS NOT NULL;

CREATE INDEX idx_comment_votes_comment ON comment_votes (comment_id);

-- --------------------------------------------------------------------------
-- 2.15 신고
-- --------------------------------------------------------------------------
CREATE TABLE reports (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  target_type     report_target_type NOT NULL,          -- 신고 대상 (조합/댓글)
  target_id       UUID NOT NULL,                        -- 대상 ID
  reporter_ip     INET NOT NULL,                        -- 신고자 IP
  reason          TEXT,                                 -- 신고 사유
  status          report_status NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_status ON reports (status) WHERE status = 'pending';
CREATE INDEX idx_reports_target ON reports (target_type, target_id);

-- --------------------------------------------------------------------------
-- 2.16 알림
-- --------------------------------------------------------------------------
CREATE TABLE notifications (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type                  notification_type NOT NULL,
  related_entity_type   entity_type,                     -- 관련 엔티티 타입
  related_entity_id     UUID,                            -- 관련 엔티티 ID
  message               TEXT NOT NULL,                   -- 알림 메시지
  is_read               BOOLEAN NOT NULL DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications (user_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (user_id, created_at DESC)
  WHERE is_read = false;

-- --------------------------------------------------------------------------
-- 2.17 데이터 동기화 로그
-- --------------------------------------------------------------------------
CREATE TABLE data_sync_logs (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source            VARCHAR(100) NOT NULL,              -- 데이터 소스 (예: gf2.mcc.wiki)
  status            sync_status NOT NULL DEFAULT 'running',
  records_updated   INTEGER DEFAULT 0,
  error_message     TEXT,
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at      TIMESTAMPTZ
);

CREATE INDEX idx_sync_logs_status ON data_sync_logs (status, started_at DESC);


-- ============================================================================
-- 3. updated_at 자동 갱신 트리거 함수
-- ============================================================================

-- 범용 updated_at 갱신 함수
CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- updated_at 트리거 적용
CREATE TRIGGER trg_characters_updated
  BEFORE UPDATE ON characters
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_weapons_updated
  BEFORE UPDATE ON weapons
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_compositions_updated
  BEFORE UPDATE ON compositions
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_comments_updated
  BEFORE UPDATE ON comments
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE TRIGGER trg_game_patches_updated
  BEFORE UPDATE ON game_patches
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();


-- ============================================================================
-- 4. 투표 집계 트리거 함수
-- ============================================================================

-- --------------------------------------------------------------------------
-- 4.1 조합 추천/비추천 수 자동 갱신
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_composition_vote_changed()
RETURNS TRIGGER AS $$
DECLARE
  v_composition_id UUID;
  v_old_type vote_type;
  v_new_type vote_type;
BEGIN
  -- INSERT: 새 투표 추가
  IF TG_OP = 'INSERT' THEN
    v_composition_id := NEW.composition_id;
    IF NEW.vote_type = 'up' THEN
      UPDATE compositions SET upvote_count = upvote_count + 1
        WHERE id = v_composition_id;
    ELSE
      UPDATE compositions SET downvote_count = downvote_count + 1
        WHERE id = v_composition_id;
    END IF;

  -- DELETE: 투표 삭제 (취소)
  ELSIF TG_OP = 'DELETE' THEN
    v_composition_id := OLD.composition_id;
    IF OLD.vote_type = 'up' THEN
      UPDATE compositions SET upvote_count = GREATEST(upvote_count - 1, 0)
        WHERE id = v_composition_id;
    ELSE
      UPDATE compositions SET downvote_count = GREATEST(downvote_count - 1, 0)
        WHERE id = v_composition_id;
    END IF;

  -- UPDATE: 투표 변경 (추천 <-> 비추천)
  ELSIF TG_OP = 'UPDATE' THEN
    v_composition_id := NEW.composition_id;
    v_old_type := OLD.vote_type;
    v_new_type := NEW.vote_type;

    IF v_old_type != v_new_type THEN
      IF v_old_type = 'up' THEN
        UPDATE compositions SET
          upvote_count = GREATEST(upvote_count - 1, 0),
          downvote_count = downvote_count + 1
        WHERE id = v_composition_id;
      ELSE
        UPDATE compositions SET
          downvote_count = GREATEST(downvote_count - 1, 0),
          upvote_count = upvote_count + 1
        WHERE id = v_composition_id;
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_composition_vote_changed
  AFTER INSERT OR UPDATE OR DELETE ON composition_votes
  FOR EACH ROW EXECUTE FUNCTION fn_composition_vote_changed();

-- --------------------------------------------------------------------------
-- 4.2 댓글 추천 수 자동 갱신
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_comment_vote_changed()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE comments SET upvote_count = upvote_count + 1
      WHERE id = NEW.comment_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE comments SET upvote_count = GREATEST(upvote_count - 1, 0)
      WHERE id = OLD.comment_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_comment_vote_changed
  AFTER INSERT OR DELETE ON comment_votes
  FOR EACH ROW EXECUTE FUNCTION fn_comment_vote_changed();

-- --------------------------------------------------------------------------
-- 4.3 조합 등록 시 프로필 total_compositions 갱신
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_composition_count_changed()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.author_user_id IS NOT NULL THEN
    UPDATE profiles SET total_compositions = total_compositions + 1
      WHERE id = NEW.author_user_id;

  ELSIF TG_OP = 'DELETE' AND OLD.author_user_id IS NOT NULL THEN
    UPDATE profiles SET total_compositions = GREATEST(total_compositions - 1, 0)
      WHERE id = OLD.author_user_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_composition_count_changed
  AFTER INSERT OR DELETE ON compositions
  FOR EACH ROW EXECUTE FUNCTION fn_composition_count_changed();

-- --------------------------------------------------------------------------
-- 4.4 추천 받을 시 profiles.total_upvotes_received 갱신
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_profile_upvote_changed()
RETURNS TRIGGER AS $$
DECLARE
  v_author_id UUID;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.vote_type = 'up' THEN
    SELECT author_user_id INTO v_author_id
      FROM compositions WHERE id = NEW.composition_id;
    IF v_author_id IS NOT NULL THEN
      UPDATE profiles SET total_upvotes_received = total_upvotes_received + 1
        WHERE id = v_author_id;
    END IF;

  ELSIF TG_OP = 'DELETE' AND OLD.vote_type = 'up' THEN
    SELECT author_user_id INTO v_author_id
      FROM compositions WHERE id = OLD.composition_id;
    IF v_author_id IS NOT NULL THEN
      UPDATE profiles SET total_upvotes_received = GREATEST(total_upvotes_received - 1, 0)
        WHERE id = v_author_id;
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    SELECT author_user_id INTO v_author_id
      FROM compositions WHERE id = NEW.composition_id;
    IF v_author_id IS NOT NULL THEN
      -- 추천 -> 비추천 변경 시
      IF OLD.vote_type = 'up' AND NEW.vote_type = 'down' THEN
        UPDATE profiles SET total_upvotes_received = GREATEST(total_upvotes_received - 1, 0)
          WHERE id = v_author_id;
      -- 비추천 -> 추천 변경 시
      ELSIF OLD.vote_type = 'down' AND NEW.vote_type = 'up' THEN
        UPDATE profiles SET total_upvotes_received = total_upvotes_received + 1
          WHERE id = v_author_id;
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_profile_upvote_changed
  AFTER INSERT OR UPDATE OR DELETE ON composition_votes
  FOR EACH ROW EXECUTE FUNCTION fn_profile_upvote_changed();

-- --------------------------------------------------------------------------
-- 4.5 대댓글 깊이 제한 검증 트리거 (1단계만 허용)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_check_comment_depth()
RETURNS TRIGGER AS $$
DECLARE
  v_parent_parent_id UUID;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    SELECT parent_id INTO v_parent_parent_id
      FROM comments WHERE id = NEW.parent_id;

    -- 부모 댓글이 이미 대댓글이면 (parent의 parent가 존재) 거부
    IF v_parent_parent_id IS NOT NULL THEN
      RAISE EXCEPTION '대댓글은 1단계까지만 허용됩니다.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_check_comment_depth
  BEFORE INSERT ON comments
  FOR EACH ROW EXECUTE FUNCTION fn_check_comment_depth();


-- ============================================================================
-- 5. Materialized Views (통계 뷰)
-- ============================================================================

-- --------------------------------------------------------------------------
-- 5.1 캐릭터 사용률 통계 뷰
-- 전체 조합 중 각 캐릭터가 포함된 비율
-- --------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mv_character_usage_stats AS
SELECT
  cs.character_id,
  c.name_ko,
  c.class,
  c.phase_type,
  c.rarity,
  ct.tag AS content_type,
  COUNT(DISTINCT cs.composition_id) AS usage_count,
  ROUND(
    COUNT(DISTINCT cs.composition_id)::NUMERIC
    / NULLIF(
        (SELECT COUNT(DISTINCT comp.id) FROM compositions comp
         JOIN composition_tags ct2 ON ct2.composition_id = comp.id
         WHERE ct2.tag = ct.tag AND comp.is_hidden = false),
        0
      ) * 100,
    2
  ) AS usage_rate_pct
FROM composition_slots cs
JOIN characters c ON c.id = cs.character_id
JOIN compositions comp ON comp.id = cs.composition_id AND comp.is_hidden = false
JOIN composition_tags ct ON ct.composition_id = comp.id
GROUP BY cs.character_id, c.name_ko, c.class, c.phase_type, c.rarity, ct.tag
ORDER BY usage_count DESC;

-- 고유 인덱스 (새로고침 CONCURRENTLY 지원용)
CREATE UNIQUE INDEX idx_mv_char_usage
  ON mv_character_usage_stats (character_id, content_type);

-- --------------------------------------------------------------------------
-- 5.2 캐릭터 시너지 통계 뷰
-- 함께 자주 편성되는 캐릭터 쌍
-- --------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mv_character_synergy_stats AS
SELECT
  a.character_id AS character_a_id,
  ca.name_ko AS character_a_name,
  b.character_id AS character_b_id,
  cb.name_ko AS character_b_name,
  COUNT(DISTINCT a.composition_id) AS pair_count,
  ROUND(
    COUNT(DISTINCT a.composition_id)::NUMERIC
    / NULLIF(
        (SELECT COUNT(DISTINCT id) FROM compositions WHERE is_hidden = false),
        0
      ) * 100,
    2
  ) AS pair_rate_pct
FROM composition_slots a
JOIN composition_slots b
  ON a.composition_id = b.composition_id
  AND a.character_id < b.character_id          -- 중복 쌍 방지 (A,B) 만 기록
JOIN compositions comp ON comp.id = a.composition_id AND comp.is_hidden = false
JOIN characters ca ON ca.id = a.character_id
JOIN characters cb ON cb.id = b.character_id
GROUP BY a.character_id, ca.name_ko, b.character_id, cb.name_ko
HAVING COUNT(DISTINCT a.composition_id) >= 2   -- 최소 2회 이상 함께 사용
ORDER BY pair_count DESC;

CREATE UNIQUE INDEX idx_mv_synergy
  ON mv_character_synergy_stats (character_a_id, character_b_id);

-- --------------------------------------------------------------------------
-- 5.3 티어리스트 집계 뷰
-- 각 캐릭터의 콘텐츠별 투표 결과 집계
-- --------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mv_tier_list AS
SELECT
  tv.character_id,
  c.name_ko,
  c.class,
  c.phase_type,
  c.rarity,
  tv.content_type,
  tv.tier,
  COUNT(*) AS vote_count,
  ROUND(
    COUNT(*)::NUMERIC
    / NULLIF(SUM(COUNT(*)) OVER (PARTITION BY tv.character_id, tv.content_type), 0)
    * 100,
    2
  ) AS vote_pct
FROM tier_votes tv
JOIN characters c ON c.id = tv.character_id
GROUP BY tv.character_id, c.name_ko, c.class, c.phase_type, c.rarity,
         tv.content_type, tv.tier
ORDER BY tv.character_id, tv.content_type, vote_count DESC;

CREATE UNIQUE INDEX idx_mv_tier
  ON mv_tier_list (character_id, content_type, tier);

-- --------------------------------------------------------------------------
-- 5.4 Materialized View 새로고침 함수
-- Supabase Edge Function 또는 pg_cron에서 주기적으로 호출
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_refresh_stats_views()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_character_usage_stats;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_character_synergy_stats;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_tier_list;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ============================================================================
-- 6. Row Level Security (RLS) 정책
-- ============================================================================

-- 모든 테이블에 RLS 활성화
ALTER TABLE characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE character_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE weapons ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE compositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE composition_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE composition_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE composition_alternatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE composition_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tier_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE comment_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_patches ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sync_logs ENABLE ROW LEVEL SECURITY;

-- ==========================================================================
-- 6.1 캐릭터/무기 (게임 데이터) - 모두 조회 가능, 수정은 service_role만
-- ==========================================================================

-- characters: 누구나 조회 가능
CREATE POLICY "characters_select_all" ON characters
  FOR SELECT USING (true);

-- characters: 관리자(service_role)만 CUD
CREATE POLICY "characters_insert_service" ON characters
  FOR INSERT WITH CHECK (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );
CREATE POLICY "characters_update_service" ON characters
  FOR UPDATE USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );
CREATE POLICY "characters_delete_service" ON characters
  FOR DELETE USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- character_skills: 누구나 조회, 관리자만 CUD
CREATE POLICY "skills_select_all" ON character_skills
  FOR SELECT USING (true);
CREATE POLICY "skills_modify_service" ON character_skills
  FOR ALL USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- weapons: 누구나 조회, 관리자만 CUD
CREATE POLICY "weapons_select_all" ON weapons
  FOR SELECT USING (true);
CREATE POLICY "weapons_modify_service" ON weapons
  FOR ALL USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- ==========================================================================
-- 6.2 프로필
-- ==========================================================================

-- 누구나 프로필 조회 가능
CREATE POLICY "profiles_select_all" ON profiles
  FOR SELECT USING (true);

-- 본인 프로필만 수정 가능
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- 회원 가입 시 프로필 생성 (본인만)
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- ==========================================================================
-- 6.3 뱃지 - 모두 조회, 관리자만 관리
-- ==========================================================================
CREATE POLICY "badges_select_all" ON badges
  FOR SELECT USING (true);
CREATE POLICY "badges_modify_service" ON badges
  FOR ALL USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- ==========================================================================
-- 6.4 조합 (compositions)
-- ==========================================================================

-- 숨김 아닌 조합 누구나 조회
CREATE POLICY "compositions_select_visible" ON compositions
  FOR SELECT USING (
    is_hidden = false
    OR author_user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- 누구나 조합 등록 가능 (회원 + 비회원)
CREATE POLICY "compositions_insert_all" ON compositions
  FOR INSERT WITH CHECK (true);

-- 본인 조합만 수정 가능 (회원)
CREATE POLICY "compositions_update_own" ON compositions
  FOR UPDATE USING (
    author_user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- 본인 조합만 삭제 가능 (회원) / 관리자 삭제 가능
CREATE POLICY "compositions_delete_own" ON compositions
  FOR DELETE USING (
    author_user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- ==========================================================================
-- 6.5 조합 슬롯/태그/대체캐릭 - 조합과 동일한 접근 제어
-- ==========================================================================

-- composition_slots
CREATE POLICY "comp_slots_select_all" ON composition_slots
  FOR SELECT USING (true);
CREATE POLICY "comp_slots_insert_all" ON composition_slots
  FOR INSERT WITH CHECK (true);
CREATE POLICY "comp_slots_update_own" ON composition_slots
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM compositions
      WHERE id = composition_slots.composition_id
        AND (author_user_id = auth.uid()
             OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role')
    )
  );
CREATE POLICY "comp_slots_delete_own" ON composition_slots
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM compositions
      WHERE id = composition_slots.composition_id
        AND (author_user_id = auth.uid()
             OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role')
    )
  );

-- composition_tags
CREATE POLICY "comp_tags_select_all" ON composition_tags
  FOR SELECT USING (true);
CREATE POLICY "comp_tags_insert_all" ON composition_tags
  FOR INSERT WITH CHECK (true);
CREATE POLICY "comp_tags_update_own" ON composition_tags
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM compositions
      WHERE id = composition_tags.composition_id
        AND (author_user_id = auth.uid()
             OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role')
    )
  );
CREATE POLICY "comp_tags_delete_own" ON composition_tags
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM compositions
      WHERE id = composition_tags.composition_id
        AND (author_user_id = auth.uid()
             OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role')
    )
  );

-- composition_alternatives
CREATE POLICY "comp_alt_select_all" ON composition_alternatives
  FOR SELECT USING (true);
CREATE POLICY "comp_alt_insert_all" ON composition_alternatives
  FOR INSERT WITH CHECK (true);
CREATE POLICY "comp_alt_modify_own" ON composition_alternatives
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM compositions
      WHERE id = composition_alternatives.composition_id
        AND (author_user_id = auth.uid()
             OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role')
    )
  );

-- ==========================================================================
-- 6.6 투표 (composition_votes)
-- ==========================================================================

-- 누구나 투표 현황 조회
CREATE POLICY "comp_votes_select_all" ON composition_votes
  FOR SELECT USING (true);

-- 누구나 투표 가능 (중복 제한은 UNIQUE 제약으로)
CREATE POLICY "comp_votes_insert_all" ON composition_votes
  FOR INSERT WITH CHECK (true);

-- 본인 투표만 수정 (투표 변경)
CREATE POLICY "comp_votes_update_own" ON composition_votes
  FOR UPDATE USING (
    user_id = auth.uid()
    OR (user_id IS NULL)  -- 비회원은 API 레벨에서 IP 검증
  );

-- 본인 투표만 삭제 (투표 취소)
CREATE POLICY "comp_votes_delete_own" ON composition_votes
  FOR DELETE USING (
    user_id = auth.uid()
    OR (user_id IS NULL)
  );

-- ==========================================================================
-- 6.7 티어 투표 (tier_votes)
-- ==========================================================================
CREATE POLICY "tier_votes_select_all" ON tier_votes
  FOR SELECT USING (true);
CREATE POLICY "tier_votes_insert_all" ON tier_votes
  FOR INSERT WITH CHECK (true);
CREATE POLICY "tier_votes_update_own" ON tier_votes
  FOR UPDATE USING (
    user_id = auth.uid() OR user_id IS NULL
  );
CREATE POLICY "tier_votes_delete_own" ON tier_votes
  FOR DELETE USING (
    user_id = auth.uid() OR user_id IS NULL
  );

-- ==========================================================================
-- 6.8 댓글 (comments)
-- ==========================================================================

-- 숨김 아닌 댓글 조회
CREATE POLICY "comments_select_visible" ON comments
  FOR SELECT USING (
    is_hidden = false
    OR user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- 누구나 댓글 작성 가능
CREATE POLICY "comments_insert_all" ON comments
  FOR INSERT WITH CHECK (true);

-- 본인 댓글만 수정
CREATE POLICY "comments_update_own" ON comments
  FOR UPDATE USING (
    user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- 본인 댓글만 삭제 / 관리자 삭제
CREATE POLICY "comments_delete_own" ON comments
  FOR DELETE USING (
    user_id = auth.uid()
    OR (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- ==========================================================================
-- 6.9 댓글 투표 (comment_votes)
-- ==========================================================================
CREATE POLICY "comment_votes_select_all" ON comment_votes
  FOR SELECT USING (true);
CREATE POLICY "comment_votes_insert_all" ON comment_votes
  FOR INSERT WITH CHECK (true);
CREATE POLICY "comment_votes_delete_own" ON comment_votes
  FOR DELETE USING (
    user_id = auth.uid() OR user_id IS NULL
  );

-- ==========================================================================
-- 6.10 신고 (reports)
-- ==========================================================================

-- 누구나 신고 가능
CREATE POLICY "reports_insert_all" ON reports
  FOR INSERT WITH CHECK (true);

-- 관리자만 신고 목록 조회/처리
CREATE POLICY "reports_select_service" ON reports
  FOR SELECT USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );
CREATE POLICY "reports_update_service" ON reports
  FOR UPDATE USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

-- ==========================================================================
-- 6.11 알림 (notifications)
-- ==========================================================================

-- 본인 알림만 조회
CREATE POLICY "notifications_select_own" ON notifications
  FOR SELECT USING (user_id = auth.uid());

-- 시스템이 알림 생성 (service_role)
CREATE POLICY "notifications_insert_service" ON notifications
  FOR INSERT WITH CHECK (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
    OR user_id = auth.uid()
  );

-- 본인 알림 읽음 처리
CREATE POLICY "notifications_update_own" ON notifications
  FOR UPDATE USING (user_id = auth.uid());

-- 본인 알림 삭제
CREATE POLICY "notifications_delete_own" ON notifications
  FOR DELETE USING (user_id = auth.uid());

-- ==========================================================================
-- 6.12 게임 패치 / 동기화 로그 - 공개 조회, 관리자만 관리
-- ==========================================================================
CREATE POLICY "game_patches_select_all" ON game_patches
  FOR SELECT USING (true);
CREATE POLICY "game_patches_modify_service" ON game_patches
  FOR ALL USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );

CREATE POLICY "sync_logs_select_all" ON data_sync_logs
  FOR SELECT USING (true);
CREATE POLICY "sync_logs_modify_service" ON data_sync_logs
  FOR ALL USING (
    (SELECT current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
  );


-- ============================================================================
-- 7. 알림 생성 함수 (댓글/추천 시 자동 알림)
-- ============================================================================

-- --------------------------------------------------------------------------
-- 7.1 조합에 댓글 달릴 때 작성자에게 알림
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_notify_on_comment()
RETURNS TRIGGER AS $$
DECLARE
  v_author_id UUID;
  v_comp_title VARCHAR;
BEGIN
  -- 조합 작성자 ID 조회
  SELECT author_user_id, title INTO v_author_id, v_comp_title
    FROM compositions WHERE id = NEW.composition_id;

  -- 작성자가 회원이고, 자기 자신의 댓글이 아닌 경우에만 알림
  IF v_author_id IS NOT NULL AND v_author_id != COALESCE(NEW.user_id, '00000000-0000-0000-0000-000000000000'::uuid) THEN
    INSERT INTO notifications (user_id, type, related_entity_type, related_entity_id, message)
    VALUES (
      v_author_id,
      'comment',
      'composition',
      NEW.composition_id,
      COALESCE(NEW.author_nickname, '회원') || '님이 "' || LEFT(v_comp_title, 30) || '" 조합에 댓글을 남겼습니다.'
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_on_comment
  AFTER INSERT ON comments
  FOR EACH ROW EXECUTE FUNCTION fn_notify_on_comment();

-- --------------------------------------------------------------------------
-- 7.2 조합에 추천 받을 때 작성자에게 알림 (10의 배수마다)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_notify_on_upvote()
RETURNS TRIGGER AS $$
DECLARE
  v_author_id UUID;
  v_comp_title VARCHAR;
  v_current_count INTEGER;
BEGIN
  IF NEW.vote_type = 'up' THEN
    SELECT author_user_id, title, upvote_count
      INTO v_author_id, v_comp_title, v_current_count
      FROM compositions WHERE id = NEW.composition_id;

    -- 10의 배수 달성 시 알림 (10, 20, 30, 50, 100 ...)
    IF v_author_id IS NOT NULL AND v_current_count > 0 AND v_current_count % 10 = 0 THEN
      INSERT INTO notifications (user_id, type, related_entity_type, related_entity_id, message)
      VALUES (
        v_author_id,
        'upvote',
        'composition',
        NEW.composition_id,
        '"' || LEFT(v_comp_title, 30) || '" 조합이 추천 ' || v_current_count || '개를 달성했습니다!'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_on_upvote
  AFTER INSERT ON composition_votes
  FOR EACH ROW EXECUTE FUNCTION fn_notify_on_upvote();


-- ============================================================================
-- 8. 유틸리티 함수
-- ============================================================================

-- --------------------------------------------------------------------------
-- 8.1 조합 조회수 증가 함수 (클라이언트에서 RPC로 호출)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_increment_view_count(p_composition_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE compositions
  SET view_count = view_count + 1
  WHERE id = p_composition_id AND is_hidden = false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------------
-- 8.2 비회원 비밀번호 검증 함수
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_verify_guest_password(
  p_target_type TEXT,           -- 'composition' 또는 'comment'
  p_target_id UUID,
  p_password TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_target_type = 'composition' THEN
    SELECT author_password_hash INTO v_hash
      FROM compositions WHERE id = p_target_id;
  ELSIF p_target_type = 'comment' THEN
    SELECT author_password_hash INTO v_hash
      FROM comments WHERE id = p_target_id;
  ELSE
    RETURN false;
  END IF;

  IF v_hash IS NULL THEN
    RETURN false;
  END IF;

  RETURN v_hash = crypt(p_password, v_hash);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------------
-- 8.3 캐릭터별 티어 최빈값 조회 함수
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_get_character_tier(
  p_character_id UUID,
  p_content_type content_tag
)
RETURNS tier_grade AS $$
DECLARE
  v_tier tier_grade;
BEGIN
  SELECT tier INTO v_tier
  FROM mv_tier_list
  WHERE character_id = p_character_id
    AND content_type = p_content_type
  ORDER BY vote_count DESC
  LIMIT 1;

  RETURN v_tier;
END;
$$ LANGUAGE plpgsql STABLE;


-- ============================================================================
-- 9. Supabase Realtime 구독 설정
-- 투표 실시간 반영을 위한 Publication 설정
-- ============================================================================

-- 조합 테이블의 투표 수 변경을 실시간으로 구독 가능하도록 설정
ALTER PUBLICATION supabase_realtime ADD TABLE compositions;
ALTER PUBLICATION supabase_realtime ADD TABLE comments;


-- ============================================================================
-- 완료: 초기 스키마 마이그레이션 적용 완료
-- 다음 단계: seed.sql로 초기 데이터 입력
-- ============================================================================
