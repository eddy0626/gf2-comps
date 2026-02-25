/**
 * 무기 목록 API
 * GET /api/weapons — 무기 목록 조회
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 무기 목록 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { searchParams } = new URL(request.url);

    // 필터 파라미터
    const characterId = searchParams.get('character_id');
    const type = searchParams.get('type');
    const rarity = searchParams.get('rarity');
    const search = searchParams.get('search');

    let query = supabase
      .from('weapons')
      .select(`
        id,
        name_ko,
        name_en,
        type,
        rarity,
        stats,
        image_url,
        character_id,
        characters (
          id,
          name_ko,
          name_en
        ),
        created_at,
        updated_at
      `)
      .order('name_ko', { ascending: true });

    // 캐릭터별 필터 (전용 무기)
    if (characterId) {
      if (!isValidUUID(characterId)) {
        return badRequest('올바른 캐릭터 ID가 아닙니다.');
      }
      // 해당 캐릭터 전용 무기 또는 범용 무기
      query = query.or(`character_id.eq.${characterId},character_id.is.null`);
    }

    // 무기 타입 필터
    if (type) {
      query = query.eq('type', type);
    }

    // 레어리티 필터
    if (rarity) {
      if (!['elite', 'standard'].includes(rarity)) {
        return badRequest('유효하지 않은 레어리티입니다.');
      }
      query = query.eq('rarity', rarity);
    }

    // 이름 검색
    if (search && search.trim().length > 0) {
      query = query.or(
        `name_ko.ilike.%${search.trim()}%,name_en.ilike.%${search.trim()}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error('무기 목록 조회 오류:', error);
      return serverError('무기 목록을 불러오는 중 오류가 발생했습니다.');
    }

    return successResponse(data || []);
  } catch (err) {
    console.error('무기 목록 API 오류:', err);
    return serverError();
  }
}
