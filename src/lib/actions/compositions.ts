'use server';

/**
 * 조합 관련 서버 액션
 * React Server Component에서 직접 호출 가능
 */

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/utils/ip';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { validateComposition, type CompositionInput } from '@/lib/utils/validation';
import { verifyGuestPassword } from '@/lib/utils/password';
import { revalidatePath } from 'next/cache';

// ============================================================================
// 타입 정의
// ============================================================================

interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

// ============================================================================
// createComposition — 조합 등록 서버 액션
// ============================================================================
export async function createComposition(
  input: CompositionInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIp();

    // Rate limiting: IP당 10분에 1개
    if (!checkRateLimit(clientIp, 'create_composition', 1, 10 * 60 * 1000)) {
      return { success: false, error: '조합 등록은 10분에 1개만 가능합니다.' };
    }

    // 유효성 검증
    const validation = validateComposition(input);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' ') };
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    // 비회원 닉네임/비밀번호 검증
    if (!user) {
      if (!input.author_nickname || !input.author_password) {
        return { success: false, error: '비회원은 닉네임과 비밀번호를 입력해야 합니다.' };
      }
    }

    // 현재 패치 버전
    const { data: currentPatch } = await supabase
      .from('game_patches')
      .select('version')
      .eq('is_current', true)
      .single();

    // 비회원 비밀번호 해시
    let passwordHash: string | null = null;
    if (!user && input.author_password) {
      const { data: hashData, error: hashError } = await adminClient.rpc('fn_hash_password', {
        p_password: input.author_password,
      });

      if (hashError) {
        return { success: false, error: '비밀번호 처리 중 오류가 발생했습니다.' };
      }
      passwordHash = hashData;
    }

    // 조합 INSERT
    const { data: composition, error: compError } = await adminClient
      .from('compositions')
      .insert({
        title: input.title,
        description: input.description || null,
        author_user_id: user?.id || null,
        author_nickname: user ? null : input.author_nickname,
        author_password_hash: passwordHash,
        patch_version: currentPatch?.version || null,
      })
      .select('id')
      .single();

    if (compError) {
      console.error('조합 생성 오류:', compError);
      return { success: false, error: '조합 등록에 실패했습니다.' };
    }

    const compositionId = composition.id;

    // 슬롯 INSERT
    const slots = input.slots.map((slot) => ({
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
      await adminClient.from('compositions').delete().eq('id', compositionId);
      return { success: false, error: '캐릭터 슬롯 등록에 실패했습니다.' };
    }

    // 태그 INSERT
    const tags = input.tags.map((tag) => ({
      composition_id: compositionId,
      tag,
    }));

    const { error: tagsError } = await adminClient
      .from('composition_tags')
      .insert(tags);

    if (tagsError) {
      await adminClient.from('compositions').delete().eq('id', compositionId);
      return { success: false, error: '태그 등록에 실패했습니다.' };
    }

    // 대체 캐릭터 INSERT
    if (input.alternatives && input.alternatives.length > 0) {
      const alternatives = input.alternatives.map((alt) => ({
        composition_id: compositionId,
        slot_order: alt.slot_order,
        character_id: alt.character_id,
        note: alt.note || null,
      }));

      await adminClient.from('composition_alternatives').insert(alternatives);
    }

    // 캐시 갱신
    revalidatePath('/');
    revalidatePath('/compositions');

    return { success: true, data: { id: compositionId } };
  } catch (err) {
    console.error('조합 등록 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}

// ============================================================================
// updateComposition — 조합 수정 서버 액션
// ============================================================================
export async function updateComposition(
  id: string,
  input: CompositionInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const supabase = createClient();
    const adminClient = createAdminClient();

    // 유효성 검증
    const validation = validateComposition(input);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' ') };
    }

    // 기존 조합 조회
    const { data: existing } = await adminClient
      .from('compositions')
      .select('id, author_user_id')
      .eq('id', id)
      .single();

    if (!existing) {
      return { success: false, error: '조합을 찾을 수 없습니다.' };
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.author_user_id) {
      if (!user || user.id !== existing.author_user_id) {
        return { success: false, error: '본인의 조합만 수정할 수 있습니다.' };
      }
    } else {
      // 비회원: 비밀번호 검증
      if (!input.author_password) {
        return { success: false, error: '비밀번호가 필요합니다.' };
      }

      const isValid = await verifyGuestPassword('composition', id, input.author_password);
      if (!isValid) {
        return { success: false, error: '비밀번호가 일치하지 않습니다.' };
      }
    }

    // 조합 업데이트
    await adminClient
      .from('compositions')
      .update({
        title: input.title,
        description: input.description || null,
      })
      .eq('id', id);

    // 기존 데이터 삭제 후 재생성
    await adminClient.from('composition_slots').delete().eq('composition_id', id);
    await adminClient.from('composition_tags').delete().eq('composition_id', id);
    await adminClient.from('composition_alternatives').delete().eq('composition_id', id);

    // 새 슬롯
    const slots = input.slots.map((slot) => ({
      composition_id: id,
      character_id: slot.character_id,
      weapon_id: slot.weapon_id || null,
      role_note: slot.role_note || null,
      slot_order: slot.slot_order,
    }));
    await adminClient.from('composition_slots').insert(slots);

    // 새 태그
    const tags = input.tags.map((tag) => ({
      composition_id: id,
      tag,
    }));
    await adminClient.from('composition_tags').insert(tags);

    // 새 대체 캐릭터
    if (input.alternatives && input.alternatives.length > 0) {
      const alternatives = input.alternatives.map((alt) => ({
        composition_id: id,
        slot_order: alt.slot_order,
        character_id: alt.character_id,
        note: alt.note || null,
      }));
      await adminClient.from('composition_alternatives').insert(alternatives);
    }

    // 캐시 갱신
    revalidatePath('/');
    revalidatePath('/compositions');
    revalidatePath(`/compositions/${id}`);

    return { success: true, data: { id } };
  } catch (err) {
    console.error('조합 수정 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}

// ============================================================================
// deleteComposition — 조합 삭제 서버 액션
// ============================================================================
export async function deleteComposition(
  id: string,
  password?: string
): Promise<ActionResult> {
  try {
    const supabase = createClient();
    const adminClient = createAdminClient();

    // 기존 조합 조회
    const { data: existing } = await adminClient
      .from('compositions')
      .select('id, author_user_id')
      .eq('id', id)
      .single();

    if (!existing) {
      return { success: false, error: '조합을 찾을 수 없습니다.' };
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.author_user_id) {
      if (!user || user.id !== existing.author_user_id) {
        return { success: false, error: '본인의 조합만 삭제할 수 있습니다.' };
      }
    } else {
      if (!password) {
        return { success: false, error: '비밀번호가 필요합니다.' };
      }

      const isValid = await verifyGuestPassword('composition', id, password);
      if (!isValid) {
        return { success: false, error: '비밀번호가 일치하지 않습니다.' };
      }
    }

    // 삭제 (CASCADE)
    const { error } = await adminClient
      .from('compositions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('조합 삭제 오류:', error);
      return { success: false, error: '조합 삭제에 실패했습니다.' };
    }

    // 캐시 갱신
    revalidatePath('/');
    revalidatePath('/compositions');

    return { success: true };
  } catch (err) {
    console.error('조합 삭제 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}
