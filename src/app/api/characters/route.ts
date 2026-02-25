/**
 * 캐릭터 목록 API
 * GET /api/characters — 캐릭터 목록 조회
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { VALID_CHARACTER_CLASSES, VALID_PHASE_TYPES } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 캐릭터 목록 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { searchParams } = new URL(request.url);

    // 필터 파라미터
    const characterClass = searchParams.get('class');
    const phaseType = searchParams.get('phase_type');
    const rarity = searchParams.get('rarity');
    const search = searchParams.get('search');

    let query = supabase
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
        updated_at
      `)
      .order('name_ko', { ascending: true });

    // 클래스 필터
    if (characterClass) {
      if (!VALID_CHARACTER_CLASSES.includes(characterClass as typeof VALID_CHARACTER_CLASSES[number])) {
        return badRequest('유효하지 않은 클래스입니다.');
      }
      query = query.eq('class', characterClass);
    }

    // 위상 속성 필터
    if (phaseType) {
      if (!VALID_PHASE_TYPES.includes(phaseType as typeof VALID_PHASE_TYPES[number])) {
        return badRequest('유효하지 않은 위상 속성입니다.');
      }
      query = query.eq('phase_type', phaseType);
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
      console.error('캐릭터 목록 조회 오류:', error);
      return serverError('캐릭터 목록을 불러오는 중 오류가 발생했습니다.');
    }

    return successResponse(data || []);
  } catch (err) {
    console.error('캐릭터 목록 API 오류:', err);
    return serverError();
  }
}
