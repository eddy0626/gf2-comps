/**
 * 조합 상세 API
 * GET    /api/compositions/[id] — 조합 상세 조회
 * PUT    /api/compositions/[id] — 조합 수정
 * DELETE /api/compositions/[id] — 조합 삭제
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateComposition, isValidUUID } from '@/lib/utils/validation';
import { verifyGuestPassword } from '@/lib/utils/password';
import {
  successResponse,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 조합 상세 조회
// ============================================================================
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();

    // 조회수 증가 (RPC 호출)
    await adminClient.rpc('fn_increment_view_count', {
      p_composition_id: id,
    });

    // 조합 상세 조회 (모든 관련 데이터 조인)
    const { data, error } = await supabase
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
        is_hidden,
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
            stats,
            image_url,
            thumbnail_url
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
        ),
        composition_tags (
          id,
          tag
        ),
        composition_alternatives (
          id,
          slot_order,
          character_id,
          note,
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
        profiles:author_user_id (
          nickname,
          avatar_url,
          activity_level,
          badge_ids
        )
      `)
      .eq('id', id)
      .single();

    if (error || !data) {
      console.error('조합 상세 조회 오류:', error);
      return notFound('조합을 찾을 수 없습니다.');
    }

    return successResponse(data);
  } catch (err) {
    console.error('조합 상세 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// PUT — 조합 수정
// ============================================================================
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();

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

    // 기존 조합 조회
    const { data: existing, error: fetchError } = await adminClient
      .from('compositions')
      .select('id, author_user_id, author_password_hash')
      .eq('id', id)
      .single();

    if (fetchError || !existing) {
      return notFound('조합을 찾을 수 없습니다.');
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.author_user_id) {
      // 회원 작성 조합: user_id 매칭 확인
      if (!user || user.id !== existing.author_user_id) {
        return forbidden('본인의 조합만 수정할 수 있습니다.');
      }
    } else {
      // 비회원 작성 조합: 비밀번호 검증
      const password = body.author_password as string;
      if (!password) {
        return unauthorized('비회원 조합 수정 시 비밀번호가 필요합니다.');
      }

      const isValid = await verifyGuestPassword('composition', id, password);
      if (!isValid) {
        return forbidden('비밀번호가 일치하지 않습니다.');
      }
    }

    // 조합 기본 정보 업데이트
    const { error: updateError } = await adminClient
      .from('compositions')
      .update({
        title: body.title as string,
        description: (body.description as string) || null,
      })
      .eq('id', id);

    if (updateError) {
      console.error('조합 수정 오류:', updateError);
      return serverError('조합 수정에 실패했습니다.');
    }

    // 기존 슬롯 삭제 후 재생성
    await adminClient.from('composition_slots').delete().eq('composition_id', id);
    await adminClient.from('composition_tags').delete().eq('composition_id', id);
    await adminClient.from('composition_alternatives').delete().eq('composition_id', id);

    // 새 슬롯 INSERT
    const slots = (body.slots as Array<{
      character_id: string;
      weapon_id?: string | null;
      role_note?: string | null;
      slot_order: number;
    }>).map((slot) => ({
      composition_id: id,
      character_id: slot.character_id,
      weapon_id: slot.weapon_id || null,
      role_note: slot.role_note || null,
      slot_order: slot.slot_order,
    }));

    const { error: slotsError } = await adminClient
      .from('composition_slots')
      .insert(slots);

    if (slotsError) {
      console.error('슬롯 수정 오류:', slotsError);
      return serverError('캐릭터 슬롯 수정에 실패했습니다.');
    }

    // 새 태그 INSERT
    const tags = (body.tags as string[]).map((tag) => ({
      composition_id: id,
      tag,
    }));

    const { error: tagsError } = await adminClient
      .from('composition_tags')
      .insert(tags);

    if (tagsError) {
      console.error('태그 수정 오류:', tagsError);
    }

    // 새 대체 캐릭터 INSERT
    if (body.alternatives && Array.isArray(body.alternatives) && body.alternatives.length > 0) {
      const alternatives = (body.alternatives as Array<{
        slot_order: number;
        character_id: string;
        note?: string | null;
      }>).map((alt) => ({
        composition_id: id,
        slot_order: alt.slot_order,
        character_id: alt.character_id,
        note: alt.note || null,
      }));

      await adminClient.from('composition_alternatives').insert(alternatives);
    }

    return successResponse({ id });
  } catch (err) {
    console.error('조합 수정 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// DELETE — 조합 삭제
// ============================================================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!isValidUUID(id)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();

    // 기존 조합 조회
    const { data: existing, error: fetchError } = await adminClient
      .from('compositions')
      .select('id, author_user_id, author_password_hash')
      .eq('id', id)
      .single();

    if (fetchError || !existing) {
      return notFound('조합을 찾을 수 없습니다.');
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.author_user_id) {
      // 회원 작성 조합
      if (!user || user.id !== existing.author_user_id) {
        return forbidden('본인의 조합만 삭제할 수 있습니다.');
      }
    } else {
      // 비회원 작성 조합: 비밀번호 검증
      let body: Record<string, unknown> = {};
      try {
        body = await request.json();
      } catch {
        return badRequest('비회원 조합 삭제 시 비밀번호가 필요합니다.');
      }

      const password = body.author_password as string;
      if (!password) {
        return unauthorized('비회원 조합 삭제 시 비밀번호가 필요합니다.');
      }

      const isValid = await verifyGuestPassword('composition', id, password);
      if (!isValid) {
        return forbidden('비밀번호가 일치하지 않습니다.');
      }
    }

    // 조합 삭제 (CASCADE로 관련 데이터 모두 삭제)
    const { error: deleteError } = await adminClient
      .from('compositions')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('조합 삭제 오류:', deleteError);
      return serverError('조합 삭제에 실패했습니다.');
    }

    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('조합 삭제 API 오류:', err);
    return serverError();
  }
}
