/**
 * 캐릭터 사용 통계 API
 * GET /api/characters/[id]/stats — 캐릭터 사용률 + 시너지 통계
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 캐릭터 사용 통계 조회
// ============================================================================
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const characterId = params.id;

    if (!isValidUUID(characterId)) {
      return badRequest('올바른 캐릭터 ID가 아닙니다.');
    }

    const supabase = createClient();

    // 캐릭터 존재 확인
    const { data: character } = await supabase
      .from('characters')
      .select('id, name_ko')
      .eq('id', characterId)
      .single();

    if (!character) {
      return notFound('캐릭터를 찾을 수 없습니다.');
    }

    // 사용률 통계 (mv_character_usage_stats)
    const { data: usageStats, error: usageError } = await supabase
      .from('mv_character_usage_stats')
      .select('*')
      .eq('character_id', characterId);

    if (usageError) {
      console.error('사용률 통계 조회 오류:', usageError);
      // Materialized View가 아직 없을 수 있으므로 빈 배열 반환
    }

    // 시너지 통계 (mv_character_synergy_stats)
    // 해당 캐릭터가 A 또는 B 위치에 있는 쌍 조회
    const { data: synergyStatsA, error: synergyErrorA } = await supabase
      .from('mv_character_synergy_stats')
      .select('*')
      .eq('character_a_id', characterId)
      .order('pair_count', { ascending: false })
      .limit(10);

    const { data: synergyStatsB, error: synergyErrorB } = await supabase
      .from('mv_character_synergy_stats')
      .select('*')
      .eq('character_b_id', characterId)
      .order('pair_count', { ascending: false })
      .limit(10);

    if (synergyErrorA || synergyErrorB) {
      console.error('시너지 통계 조회 오류:', synergyErrorA || synergyErrorB);
    }

    // 시너지 통계 합치기 + 파트너 캐릭터 정리
    const synergyStats = [
      ...(synergyStatsA || []).map((s) => ({
        partner_id: s.character_b_id,
        partner_name: s.character_b_name,
        pair_count: s.pair_count,
        pair_rate_pct: s.pair_rate_pct,
      })),
      ...(synergyStatsB || []).map((s) => ({
        partner_id: s.character_a_id,
        partner_name: s.character_a_name,
        pair_count: s.pair_count,
        pair_rate_pct: s.pair_rate_pct,
      })),
    ]
      .sort((a, b) => b.pair_count - a.pair_count)
      .slice(0, 10);

    // 티어 투표 통계 (mv_tier_list)
    const { data: tierStats, error: tierError } = await supabase
      .from('mv_tier_list')
      .select('*')
      .eq('character_id', characterId);

    if (tierError) {
      console.error('티어 통계 조회 오류:', tierError);
    }

    return successResponse({
      character_id: characterId,
      character_name: character.name_ko,
      usage_stats: usageStats || [],
      synergy_stats: synergyStats,
      tier_stats: tierStats || [],
    });
  } catch (err) {
    console.error('캐릭터 통계 API 오류:', err);
    return serverError();
  }
}
