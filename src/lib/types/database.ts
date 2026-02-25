// ============================================================================
// GF2 Comps - Database TypeScript Types
// DB 스키마에 맞는 타입 정의
// ============================================================================

// --------------------------------------------------------------------------
// ENUM Types
// --------------------------------------------------------------------------

export type CharacterClass = 'bulwark' | 'sentinel' | 'vanguard' | 'support';

export type PhaseType = 'electric' | 'hydro' | 'corrosion' | 'freeze' | 'burn' | 'physical';

export type RarityType = 'elite' | 'standard';

export type ContentTag = 'story' | 'supply' | 'simulation' | 'pvp' | 'guild_raid' | 'event';

export type VoteType = 'up' | 'down';

export type TierGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export type ReportTargetType = 'composition' | 'comment';

export type ReportStatus = 'pending' | 'resolved' | 'dismissed';

export type NotificationType = 'comment' | 'upvote' | 'system';

export type EntityType = 'composition' | 'comment' | 'character';

export type SkillType = 'active' | 'passive' | 'ultimate' | 'neural';

export type SyncStatus = 'running' | 'success' | 'failed';

export type BadgeConditionType =
  | 'total_compositions'
  | 'total_upvotes_received'
  | 'total_comments'
  | 'first_composition'
  | 'tier_voter'
  | 'activity_streak';

export type ActivityLevel = 'newcomer' | 'active' | 'veteran' | 'expert' | 'legend';

// --------------------------------------------------------------------------
// JSONB Types
// --------------------------------------------------------------------------

export interface CharacterStats {
  hp?: number;
  atk?: number;
  def?: number;
  crit_rate?: number;
  crit_dmg?: number;
}

export interface WeaponStats {
  atk?: number;
  [key: string]: number | undefined;
}

// --------------------------------------------------------------------------
// Table Row Types (SELECT results)
// --------------------------------------------------------------------------

export interface GamePatch {
  id: string;
  version: string;
  name: string | null;
  release_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface Character {
  id: string;
  name_ko: string;
  name_en: string | null;
  name_cn: string | null;
  class: CharacterClass;
  phase_type: PhaseType;
  rarity: RarityType;
  stats: CharacterStats;
  image_url: string | null;
  thumbnail_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CharacterSkill {
  id: string;
  character_id: string;
  name: string;
  description: string | null;
  skill_type: SkillType;
  icon_url: string | null;
  created_at: string;
}

export interface Weapon {
  id: string;
  name_ko: string;
  name_en: string | null;
  type: string;
  rarity: RarityType;
  stats: WeaponStats;
  image_url: string | null;
  character_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  nickname: string;
  avatar_url: string | null;
  badge_ids: string[];
  total_compositions: number;
  total_upvotes_received: number;
  activity_level: ActivityLevel;
  created_at: string;
  updated_at: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string | null;
  icon_url: string | null;
  condition_type: BadgeConditionType;
  condition_value: number;
  created_at: string;
}

export interface Composition {
  id: string;
  title: string;
  description: string | null;
  author_user_id: string | null;
  author_nickname: string | null;
  author_password_hash: string | null;
  view_count: number;
  upvote_count: number;
  downvote_count: number;
  patch_version: string | null;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompositionSlot {
  id: string;
  composition_id: string;
  slot_order: number;
  character_id: string;
  weapon_id: string | null;
  role_note: string | null;
}

export interface CompositionTag {
  id: string;
  composition_id: string;
  tag: ContentTag;
}

export interface CompositionAlternative {
  id: string;
  composition_id: string;
  slot_order: number;
  character_id: string;
  note: string | null;
}

export interface CompositionVote {
  id: string;
  composition_id: string;
  user_id: string | null;
  voter_ip: string | null;
  vote_type: VoteType;
  created_at: string;
}

export interface Comment {
  id: string;
  composition_id: string;
  parent_id: string | null;
  user_id: string | null;
  author_nickname: string | null;
  author_password_hash: string | null;
  content: string;
  upvote_count: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommentVote {
  id: string;
  comment_id: string;
  user_id: string | null;
  voter_ip: string | null;
  created_at: string;
}

export interface TierVote {
  id: string;
  character_id: string;
  content_type: ContentTag;
  user_id: string | null;
  voter_ip: string | null;
  tier: TierGrade;
  created_at: string;
}

export interface Report {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  reporter_user_id: string | null;
  reporter_ip: string | null;
  reason: string;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  related_entity_type: EntityType | null;
  related_entity_id: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface DataSyncLog {
  id: string;
  source: string;
  status: SyncStatus;
  records_updated: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

// --------------------------------------------------------------------------
// Joined / Extended Types (for UI display)
// --------------------------------------------------------------------------

/** 조합 카드에 표시할 때 필요한 확장 타입 */
export interface CompositionWithDetails extends Composition {
  tags: ContentTag[];
  slots: (CompositionSlot & {
    character: Character;
    weapon: Weapon | null;
  })[];
  author_profile: Profile | null;
  comment_count?: number;
}

/** 조합 상세 페이지에서 필요한 확장 타입 */
export interface CompositionDetail extends CompositionWithDetails {
  alternatives: (CompositionAlternative & {
    character: Character;
  })[];
}

/** 캐릭터 선택 풀 (빌더용) */
export interface CharacterWithWeapons extends Character {
  weapons: Weapon[];
}

/** 티어리스트 집계 결과 */
export interface TierListEntry {
  character_id: string;
  character: Character;
  content_type: ContentTag;
  tier: TierGrade;
  vote_count: number;
  vote_pct: number;
}

// --------------------------------------------------------------------------
// Labels / Display Helpers
// --------------------------------------------------------------------------

export const CLASS_LABELS: Record<CharacterClass, string> = {
  bulwark: '방벽',
  sentinel: '보초',
  vanguard: '선봉',
  support: '지원',
};

export const PHASE_LABELS: Record<PhaseType, string> = {
  electric: '전도',
  hydro: '탁류',
  corrosion: '산성',
  freeze: '빙결',
  burn: '연소',
  physical: '물리',
};

export const RARITY_LABELS: Record<RarityType, string> = {
  elite: '정예',
  standard: '표준',
};

export const CONTENT_TAG_LABELS: Record<ContentTag, string> = {
  story: '스토리',
  supply: '보급작전',
  simulation: '모의작전',
  pvp: 'PvP',
  guild_raid: '길드 레이드',
  event: '이벤트',
};

export const TIER_LABELS: Record<TierGrade, string> = {
  S: 'S',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  newcomer: '신입',
  active: '활동중',
  veteran: '베테랑',
  expert: '전문가',
  legend: '레전드',
};
