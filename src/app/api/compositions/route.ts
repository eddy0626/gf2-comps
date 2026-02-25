/**
 * 조합 CRUD API
 * GET  /api/compositions — 조합 목록 조회
 * POST /api/compositions — 조합 등록
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { validateComposition, parsePaginationParams, VALID_SORT_OPTIONS, VALID_CHARACTER_CLASSES, VALID_PHASE_TYPES } from '@/lib/utils/validation';
import { successResponse, badRequest, rateLimited, serverError } from '@/lib/utils/api-response';

// ============================================================================
// GET — 조합 목록 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { searchParams } = new URL(request.url);

    // 페이지네이션 파라미터 파싱
    const { page, limit, offset } = parsePaginationParams(searchParams);

    // 필터 파라미터
    const tag = searchParams.get('tag');
    const characterId = searchParams.get('character_id');
    const characterClass = searchParams.get('class');
    const phaseType = searchParams.get('phase_type');
    const sort = searchParams.get('sort') || 'recent';
    const search = searchParams.get('search');

    // 정렬 옵션 검증
    if (!VALID_SORT_OPTIONS.includes(sort as typeof VALID_SORT_OPTIONS[number])) {
      return badRequest('유효하지 않은 정렬 옵션입니다.');
    }

    // 기본 쿼리: compositions + slots + characters 조인
    let query = supabase
      .from('compositions')
      .select(`
        id,
        title,
        description,
        author_user_id,
        author_nickname,
        view_count,
        upvote_count,
        downvote_count,
        patch_version,
        created_at,
        updated_at,
        composition_slots (
          id,
          slot_order,
          character_id,
          weapon_id,
          role_note,
          characters (
            id,
            name_ko,
            name_en,
            class,
            phase_type,
            rarity,
            thumbnail_url
          )
        ),
        composition_tags (
          tag
        ),
        profiles:author_user_id (
          nickname,
          avatar_url
        )
      `, { count: 'exact' })
      .eq('is_hidden', false);

    // 태그 필터
    if (tag) {
      // 특정 태그를 가진 조합만 조회 (서브쿼리 방식)
      const { data: taggedIds } = await supabase
        .from('composition_tags')
        .select('composition_id')
        .eq('tag', tag);

      if (taggedIds && taggedIds.length > 0) {
        query = query.in('id', taggedIds.map((t) => t.composition_id));
      } else {
        // 태그에 해당하는 조합이 없으면 빈 결과 반환
        return successResponse([], 200, { total: 0, page, limit });
      }
    }

    // 특정 캐릭터 포함 필터
    if (characterId) {
      const { data: charSlots } = await supabase
        .from('composition_slots')
        .select('composition_id')
        .eq('character_id', characterId);

      if (charSlots && charSlots.length > 0) {
        query = query.in('id', charSlots.map((s) => s.composition_id));
      } else {
        return successResponse([], 200, { total: 0, page, limit });
      }
    }

    // 클래스 필터 (해당 클래스 캐릭터를 포함하는 조합)
    if (characterClass) {
      if (!VALID_CHARACTER_CLASSES.includes(characterClass as typeof VALID_CHARACTER_CLASSES[number])) {
        return badRequest('유효하지 않은 클래스입니다.');
      }

      const { data: classChars } = await supabase
        .from('characters')
        .select('id')
        .eq('class', characterClass);

      if (classChars && classChars.length > 0) {
        const { data: classSlots } = await supabase
          .from('composition_slots')
          .select('composition_id')
          .in('character_id', classChars.map((c) => c.id));

        if (classSlots && classSlots.length > 0) {
          query = query.in('id', classSlots.map((s) => s.composition_id));
        } else {
          return successResponse([], 200, { total: 0, page, limit });
        }
      }
    }

    // 위상 속성 필터
    if (phaseType) {
      if (!VALID_PHASE_TYPES.includes(phaseType as typeof VALID_PHASE_TYPES[number])) {
        return badRequest('유효하지 않은 위상 속성입니다.');
      }

      const { data: phaseChars } = await supabase
        .from('characters')
        .select('id')
        .eq('phase_type', phaseType);

      if (phaseChars && phaseChars.length > 0) {
        const { data: phaseSlots } = await supabase
          .from('composition_slots')
          .select('composition_id')
          .in('character_id', phaseChars.map((c) => c.id));

        if (phaseSlots && phaseSlots.length > 0) {
          query = query.in('id', phaseSlots.map((s) => s.composition_id));
        } else {
          return successResponse([], 200, { total: 0, page, limit });
        }
      }
    }

    // 검색
    if (search && search.trim().length > 0) {
      query = query.ilike('title', `%${search.trim()}%`);
    }

    // 정렬
    switch (sort) {
      case 'votes':
        query = query.order('upvote_count', { ascending: false })
                     .order('created_at', { ascending: false });
        break;
      case 'views':
        query = query.order('view_count', { ascending: false })
                     .order('created_at', { ascending: false });
        break;
      case 'recent':
      default:
        query = query.order('created_at', { ascending: false });
        break;
    }

    // 페이지네이션
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('조합 목록 조회 오류:', error);
      return serverError('조합 목록을 불러오는 중 오류가 발생했습니다.');
    }

    return successResponse(data || [], 200, {
      total: count || 0,
      page,
      limit,
    });
  } catch (err) {
    console.error('조합 목록 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// POST — 조합 등록
// ============================================================================
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // Rate limiting: IP당 10분에 1개
    if (!checkRateLimit(clientIp, 'create_composition', 1, 10 * 60 * 1000)) {
      return rateLimited('조합 등록은 10분에 1개만 가능합니다.');
    }

    // 요청 본문 파싱
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    // 유효성 검증
    const validation = validateComposition(body);
    if (!validation.valid) {
      return badRequest(validation.errors.join(' '));
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    // 비회원인 경우 닉네임/비밀번호 필수
    if (!user) {
      if (!body.author_nickname || !body.author_password) {
        return badRequest('비회원은 닉네임과 비밀번호를 입력해야 합니다.');
      }
    }

    // 현재 패치 버전 조회
    const { data: currentPatch } = await supabase
      .from('game_patches')
      .select('version')
      .eq('is_current', true)
      .single();

    // 비회원 비밀번호 해시 생성 (pgcrypto 사용)
    let passwordHash: string | null = null;
    if (!user && body.author_password) {
      const { data: hashData, error: hashError } = await adminClient.rpc('fn_hash_password', {
        p_password: body.author_password as string,
      });

      if (hashError) {
        // fn_hash_password가 없으면 직접 SQL로 해시
        const { data: sqlHash } = await adminClient
          .from('compositions')
          .select('id')
          .limit(0);

        // 폴백: service_role로 raw SQL 실행은 불가하므로 RPC 필수
        // RPC 함수가 없는 경우를 위한 에러 처리
        console.error('비밀번호 해시 생성 실패:', hashError);
        return serverError('비밀번호 처리 중 오류가 발생했습니다.');
      }
      passwordHash = hashData;
    }

    // 조합 INSERT
    const compositionData = {
      title: body.title as string,
      description: (body.description as string) || null,
      author_user_id: user?.id || null,
      author_nickname: user ? null : (body.author_nickname as string),
      author_password_hash: passwordHash,
      patch_version: currentPatch?.version || null,
    };

    const { data: composition, error: compError } = await adminClient
      .from('compositions')
      .insert(compositionData)
      .select('id')
      .single();

    if (compError) {
      console.error('조합 생성 오류:', compError);
      return serverError('조합 등록에 실패했습니다.');
    }

    const compositionId = composition.id;

    // 슬롯 INSERT
    const slots = (body.slots as Array<{
      character_id: string;
      weapon_id?: string | null;
      role_note?: string | null;
      slot_order: number;
    }>).map((slot) => ({
      composition_id: compositionId,
      character_id: slot.character_id,
      weapon_id: slot.weapon_id || null,
      role_note: slot.role_note || null,
      slot_order: slot.slot_order,
    }));

    const { error: slotsError } = await adminClient
      .from('composition_slots')
      .insert(slots);

    if (slotsError) {
      console.error('슬롯 생성 오류:', slotsError);
      // 조합 롤백 (슬롯 생성 실패 시)
      await adminClient.from('compositions').delete().eq('id', compositionId);
      return serverError('캐릭터 슬롯 등록에 실패했습니다.');
    }

    // 태그 INSERT
    const tags = (body.tags as string[]).map((tag) => ({
      composition_id: compositionId,
      tag,
    }));

    const { error: tagsError } = await adminClient
      .from('composition_tags')
      .insert(tags);

    if (tagsError) {
      console.error('태그 생성 오류:', tagsError);
      // 조합 롤백
      await adminClient.from('compositions').delete().eq('id', compositionId);
      return serverError('태그 등록에 실패했습니다.');
    }

    // 대체 캐릭터 INSERT (있는 경우)
    if (body.alternatives && Array.isArray(body.alternatives) && body.alternatives.length > 0) {
      const alternatives = (body.alternatives as Array<{
        slot_order: number;
        character_id: string;
        note?: string | null;
      }>).map((alt) => ({
        composition_id: compositionId,
        slot_order: alt.slot_order,
        character_id: alt.character_id,
        note: alt.note || null,
      }));

      const { error: altError } = await adminClient
        .from('composition_alternatives')
        .insert(alternatives);

      if (altError) {
        console.error('대체 캐릭터 생성 오류:', altError);
        // 치명적이지 않으므로 경고만 로깅
      }
    }

    return successResponse({ id: compositionId }, 201);
  } catch (err) {
    console.error('조합 등록 API 오류:', err);
    return serverError();
  }
}
