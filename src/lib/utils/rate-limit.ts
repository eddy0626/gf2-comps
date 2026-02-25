/**
 * IP 기반 Rate Limiting 유틸리티
 * 메모리 기반 간단한 구현 (서버 재시작 시 초기화)
 * 프로덕션 환경에서는 Redis 등 외부 저장소 사용 권장
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

// 액션별 rate limit 저장소
const rateLimitStore = new Map<string, Map<string, RateLimitEntry>>();

/**
 * Rate limiting 체크
 * @param ip - 클라이언트 IP 주소
 * @param action - 액션 이름 (예: 'create_composition', 'vote')
 * @param limit - 윈도우 내 최대 허용 횟수
 * @param windowMs - 윈도우 크기 (밀리초)
 * @returns true면 허용, false면 제한
 */
export function checkRateLimit(
  ip: string,
  action: string,
  limit: number,
  windowMs: number
): boolean {
  const now = Date.now();

  // 액션별 저장소 초기화
  if (!rateLimitStore.has(action)) {
    rateLimitStore.set(action, new Map());
  }

  const actionStore = rateLimitStore.get(action)!;

  // 만료된 엔트리 정리 (매 100번째 호출마다)
  if (Math.random() < 0.01) {
    cleanupExpiredEntries(actionStore, now);
  }

  const entry = actionStore.get(ip);

  // 엔트리가 없거나 만료된 경우 새로 생성
  if (!entry || now >= entry.resetAt) {
    actionStore.set(ip, {
      count: 1,
      resetAt: now + windowMs,
    });
    return true;
  }

  // 제한 내에 있는 경우
  if (entry.count < limit) {
    entry.count += 1;
    return true;
  }

  // 제한 초과
  return false;
}

/**
 * Rate limit 남은 횟수 조회
 */
export function getRateLimitRemaining(
  ip: string,
  action: string,
  limit: number
): { remaining: number; resetAt: number | null } {
  const actionStore = rateLimitStore.get(action);
  if (!actionStore) {
    return { remaining: limit, resetAt: null };
  }

  const entry = actionStore.get(ip);
  const now = Date.now();

  if (!entry || now >= entry.resetAt) {
    return { remaining: limit, resetAt: null };
  }

  return {
    remaining: Math.max(0, limit - entry.count),
    resetAt: entry.resetAt,
  };
}

/**
 * 만료된 엔트리 정리
 */
function cleanupExpiredEntries(
  store: Map<string, RateLimitEntry>,
  now: number
): void {
  for (const [key, entry] of store.entries()) {
    if (now >= entry.resetAt) {
      store.delete(key);
    }
  }
}
