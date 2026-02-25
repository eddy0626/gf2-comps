/**
 * 캐릭터 상세 API
 * GET /api/characters/[id] — 캐릭터 상세 + 스킬 + 무기 목록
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
// GET — 캐릭터 상세 조회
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

    // 캐릭터 상세 + 스킬 + 전용 무기 조회
    const { data: character, error } = await supabase
      .from('characters')
      .select(`
        id,
        name_ko,
        name_en,
        name_cn,
        class,
        phase_type,
        rarity,
        stats,
        image_url,
        thumbnail_url,
        created_at,
        updated_at,
        character_skills (
          id,
          name,
          description,
          skill_type,
          icon_url
        ),
        weapons (
          id,
          name_ko,
          name_en,
          type,
          rarity,
          stats,
          image_url
        )
      `)
      .eq('id', characterId)
      .single();

    if (error || !character) {
      console.error('캐릭터 상세 조회 오류:', error);
      return notFound('캐릭터를 찾을 수 없습니다.');
    }

    // 해당 캐릭터가 포함된 인기 조합 목록 (상위 5개)
    const { data: compositions } = await supabase
      .from('composition_slots')
      .select(`
        composition_id,
        compositions (
          id,
          title,
          upvote_count,
          downvote_count,
          view_count,
          created_at,
          is_hidden
        )
      `)
      .eq('character_id', characterId)
      .limit(20);

    // is_hidden이 false인 조합만 필터링하고 추천순 정렬
    const visibleCompositions = (compositions || [])
      .filter((c) => c.compositions && !(c.compositions as Record<string, unknown>).is_hidden)
      .sort((a, b) => {
        const aComp = a.compositions as Record<string, unknown>;
        const bComp = b.compositions as Record<string, unknown>;
        return (bComp.upvote_count as number) - (aComp.upvote_count as number);
      })
      .slice(0, 5)
      .map((c) => c.compositions);

    return successResponse({
      ...character,
      popular_compositions: visibleCompositions,
    });
  } catch (err) {
    console.error('캐릭터 상세 API 오류:', err);
    return serverError();
  }
}
