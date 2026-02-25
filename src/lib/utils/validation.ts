/**
 * 입력값 유효성 검증 유틸리티
 */

// ============================================================================
// 타입 정의
// ============================================================================

export interface CompositionSlotInput {
  character_id: string;
  weapon_id?: string | null;
  role_note?: string | null;
  slot_order: number;
}

export interface CompositionAlternativeInput {
  slot_order: number;
  character_id: string;
  note?: string | null;
}

export interface CompositionInput {
  title: string;
  description?: string | null;
  tags: string[];
  slots: CompositionSlotInput[];
  alternatives?: CompositionAlternativeInput[];
  author_nickname?: string | null;
  author_password?: string | null;
}

export interface CommentInput {
  content: string;
  parent_id?: string | null;
  author_nickname?: string | null;
  author_password?: string | null;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// ============================================================================
// 유효한 ENUM 값 목록
// ============================================================================

export const VALID_CONTENT_TAGS = [
  'story', 'supply', 'simulation', 'pvp', 'guild_raid', 'event',
] as const;

export const VALID_VOTE_TYPES = ['up', 'down'] as const;

export const VALID_TIER_GRADES = ['S', 'A', 'B', 'C', 'D'] as const;

export const VALID_CHARACTER_CLASSES = [
  'bulwark', 'sentinel', 'vanguard', 'support',
] as const;

export const VALID_PHASE_TYPES = [
  'electric', 'hydro', 'corrosion', 'freeze', 'burn', 'physical',
] as const;

export const VALID_SORT_OPTIONS = ['votes', 'recent', 'views'] as const;

// ============================================================================
// UUID 검증
// ============================================================================

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

// ============================================================================
// 조합 데이터 검증
// ============================================================================

export function validateComposition(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['요청 데이터가 올바르지 않습니다.'] };
  }

  const input = data as Record<string, unknown>;

  // 제목 검증
  if (!input.title || typeof input.title !== 'string') {
    errors.push('제목은 필수입니다.');
  } else if (input.title.length < 2 || input.title.length > 200) {
    errors.push('제목은 2~200자 이내여야 합니다.');
  }

  // 설명 검증 (선택)
  if (input.description && typeof input.description === 'string') {
    if (input.description.length > 10000) {
      errors.push('설명은 10,000자 이내여야 합니다.');
    }
  }

  // 태그 검증
  if (!Array.isArray(input.tags) || input.tags.length === 0) {
    errors.push('최소 1개의 콘텐츠 태그를 선택해야 합니다.');
  } else {
    for (const tag of input.tags) {
      if (!VALID_CONTENT_TAGS.includes(tag as typeof VALID_CONTENT_TAGS[number])) {
        errors.push(`유효하지 않은 태그입니다: ${tag}`);
      }
    }
  }

  // 슬롯 검증
  if (!Array.isArray(input.slots)) {
    errors.push('슬롯 정보는 필수입니다.');
  } else {
    if (input.slots.length < 4 || input.slots.length > 5) {
      errors.push('조합은 4~5명의 캐릭터로 구성해야 합니다.');
    }

    const characterIds = new Set<string>();
    const slotOrders = new Set<number>();

    for (const slot of input.slots as CompositionSlotInput[]) {
      // 캐릭터 ID 검증
      if (!slot.character_id || !isValidUUID(slot.character_id)) {
        errors.push('올바른 캐릭터 ID가 필요합니다.');
      }

      // 캐릭터 중복 체크
      if (characterIds.has(slot.character_id)) {
        errors.push('같은 캐릭터를 중복 배치할 수 없습니다.');
      }
      characterIds.add(slot.character_id);

      // 슬롯 순서 검증
      if (!slot.slot_order || slot.slot_order < 1 || slot.slot_order > 5) {
        errors.push('슬롯 순서는 1~5 사이여야 합니다.');
      }
      if (slotOrders.has(slot.slot_order)) {
        errors.push('슬롯 순서가 중복됩니다.');
      }
      slotOrders.add(slot.slot_order);

      // 무기 ID 검증 (선택)
      if (slot.weapon_id && !isValidUUID(slot.weapon_id)) {
        errors.push('올바른 무기 ID가 필요합니다.');
      }

      // 역할 메모 길이 제한
      if (slot.role_note && typeof slot.role_note === 'string' && slot.role_note.length > 500) {
        errors.push('역할 메모는 500자 이내여야 합니다.');
      }
    }
  }

  // 대체 캐릭터 검증 (선택)
  if (input.alternatives && Array.isArray(input.alternatives)) {
    for (const alt of input.alternatives as CompositionAlternativeInput[]) {
      if (!alt.character_id || !isValidUUID(alt.character_id)) {
        errors.push('대체 캐릭터의 올바른 캐릭터 ID가 필요합니다.');
      }
      if (!alt.slot_order || alt.slot_order < 1 || alt.slot_order > 5) {
        errors.push('대체 캐릭터의 슬롯 순서는 1~5 사이여야 합니다.');
      }
    }
  }

  // 비회원 작성 시 닉네임/비밀번호 검증 (인증되지 않은 경우 API 레벨에서 처리)
  if (input.author_nickname !== undefined && input.author_nickname !== null) {
    if (typeof input.author_nickname !== 'string' || input.author_nickname.length < 1 || input.author_nickname.length > 30) {
      errors.push('닉네임은 1~30자 이내여야 합니다.');
    }
  }
  if (input.author_password !== undefined && input.author_password !== null) {
    if (typeof input.author_password !== 'string' || input.author_password.length < 4 || input.author_password.length > 20) {
      errors.push('비밀번호는 4~20자 이내여야 합니다.');
    }
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================================
// 댓글 데이터 검증
// ============================================================================

export function validateComment(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['요청 데이터가 올바르지 않습니다.'] };
  }

  const input = data as Record<string, unknown>;

  // 내용 검증
  if (!input.content || typeof input.content !== 'string') {
    errors.push('댓글 내용은 필수입니다.');
  } else if (input.content.length < 1 || input.content.length > 2000) {
    errors.push('댓글은 1~2,000자 이내여야 합니다.');
  }

  // 부모 댓글 ID 검증 (선택)
  if (input.parent_id && typeof input.parent_id === 'string') {
    if (!isValidUUID(input.parent_id)) {
      errors.push('올바른 부모 댓글 ID가 필요합니다.');
    }
  }

  // 비회원 작성 시 닉네임/비밀번호 검증
  if (input.author_nickname !== undefined && input.author_nickname !== null) {
    if (typeof input.author_nickname !== 'string' || input.author_nickname.length < 1 || input.author_nickname.length > 30) {
      errors.push('닉네임은 1~30자 이내여야 합니다.');
    }
  }
  if (input.author_password !== undefined && input.author_password !== null) {
    if (typeof input.author_password !== 'string' || input.author_password.length < 4 || input.author_password.length > 20) {
      errors.push('비밀번호는 4~20자 이내여야 합니다.');
    }
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================================
// 페이지네이션 파라미터 파싱
// ============================================================================

export function parsePaginationParams(searchParams: URLSearchParams): {
  page: number;
  limit: number;
  offset: number;
} {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
  const offset = (page - 1) * limit;

  return { page, limit, offset };
}
