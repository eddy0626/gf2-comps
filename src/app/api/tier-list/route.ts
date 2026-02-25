/**
 * 티어리스트 API
 * GET /api/tier-list — 티어리스트 조회
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { VALID_CONTENT_TAGS } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 티어리스트 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { searchParams } = new URL(request.url);

    const contentType = searchParams.get('content_type');

    // content_type 검증
    if (contentType && !VALID_CONTENT_TAGS.includes(contentType as typeof VALID_CONTENT_TAGS[number])) {
      return badRequest('유효하지 않은 콘텐츠 타입입니다.');
    }

    // mv_tier_list 뷰 조회
    let query = supabase
      .from('mv_tier_list')
      .select('*')
      .order('vote_count', { ascending: false });

    if (contentType) {
      query = query.eq('content_type', contentType);
    }

    const { data, error } = await query;

    if (error) {
      console.error('티어리스트 조회 오류:', error);
      return serverError('티어리스트를 불러오는 중 오류가 발생했습니다.');
    }

    // 캐릭터별로 그룹핑하여 가장 많은 투표를 받은 티어 결정
    const tierMap = new Map<string, {
      character_id: string;
      name_ko: string;
      class: string;
      phase_type: string;
      rarity: string;
      content_type: string;
      best_tier: string;
      total_votes: number;
      tier_distribution: Record<string, { vote_count: number; vote_pct: number }>;
    }>();

    for (const row of data || []) {
      const key = `${row.character_id}_${row.content_type}`;

      if (!tierMap.has(key)) {
        tierMap.set(key, {
          character_id: row.character_id,
          name_ko: row.name_ko,
          class: row.class,
          phase_type: row.phase_type,
          rarity: row.rarity,
          content_type: row.content_type,
          best_tier: row.tier,
          total_votes: 0,
          tier_distribution: {},
        });
      }

      const entry = tierMap.get(key)!;
      entry.total_votes += row.vote_count;
      entry.tier_distribution[row.tier] = {
        vote_count: row.vote_count,
        vote_pct: row.vote_pct,
      };

      // 가장 높은 투표 수의 티어를 best_tier로 설정
      const currentBestVotes = entry.tier_distribution[entry.best_tier]?.vote_count || 0;
      if (row.vote_count > currentBestVotes) {
        entry.best_tier = row.tier;
      }
    }

    // 티어별 그룹핑 (S > A > B > C > D)
    const result = Array.from(tierMap.values());
    result.sort((a, b) => {
      const tierOrder: Record<string, number> = { S: 0, A: 1, B: 2, C: 3, D: 4 };
      const tierDiff = (tierOrder[a.best_tier] || 5) - (tierOrder[b.best_tier] || 5);
      if (tierDiff !== 0) return tierDiff;
      return b.total_votes - a.total_votes;
    });

    return successResponse(result);
  } catch (err) {
    console.error('티어리스트 API 오류:', err);
    return serverError();
  }
}
