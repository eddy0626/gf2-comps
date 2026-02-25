'use server';

/**
 * 투표 관련 서버 액션
 */

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/utils/ip';
import { isValidUUID, VALID_CONTENT_TAGS, VALID_TIER_GRADES, VALID_VOTE_TYPES } from '@/lib/utils/validation';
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
// voteComposition — 조합 투표 서버 액션
// ============================================================================
export async function voteComposition(
  compositionId: string,
  voteType: 'up' | 'down'
): Promise<ActionResult<{ action: string; vote_type: string | null }>> {
  try {
    if (!isValidUUID(compositionId)) {
      return { success: false, error: '올바른 조합 ID가 아닙니다.' };
    }

    if (!VALID_VOTE_TYPES.includes(voteType)) {
      return { success: false, error: '투표 타입은 "up" 또는 "down"이어야 합니다.' };
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIp();

    // 조합 존재 확인
    const { data: composition } = await supabase
      .from('compositions')
      .select('id')
      .eq('id', compositionId)
      .eq('is_hidden', false)
      .single();

    if (!composition) {
      return { success: false, error: '조합을 찾을 수 없습니다.' };
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // 회원 투표
      const { data: existingVote } = await adminClient
        .from('composition_votes')
        .select('id, vote_type')
        .eq('composition_id', compositionId)
        .eq('user_id', user.id)
        .single();

      if (existingVote) {
        if (existingVote.vote_type === voteType) {
          // 같은 타입 → 취소
          await adminClient.from('composition_votes').delete().eq('id', existingVote.id);
          revalidatePath(`/compositions/${compositionId}`);
          return { success: true, data: { action: 'cancelled', vote_type: null } };
        } else {
          // 다른 타입 → 변경
          await adminClient
            .from('composition_votes')
            .update({ vote_type: voteType })
            .eq('id', existingVote.id);
          revalidatePath(`/compositions/${compositionId}`);
          return { success: true, data: { action: 'changed', vote_type: voteType } };
        }
      } else {
        // 새 투표
        await adminClient.from('composition_votes').insert({
          composition_id: compositionId,
          user_id: user.id,
          vote_type: voteType,
        });
        revalidatePath(`/compositions/${compositionId}`);
        return { success: true, data: { action: 'voted', vote_type: voteType } };
      }
    } else {
      // 비회원 투표 (IP 기반)
      const { data: existingVote } = await adminClient
        .from('composition_votes')
        .select('id, vote_type')
        .eq('composition_id', compositionId)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      if (existingVote) {
        if (existingVote.vote_type === voteType) {
          await adminClient.from('composition_votes').delete().eq('id', existingVote.id);
          revalidatePath(`/compositions/${compositionId}`);
          return { success: true, data: { action: 'cancelled', vote_type: null } };
        } else {
          await adminClient
            .from('composition_votes')
            .update({ vote_type: voteType })
            .eq('id', existingVote.id);
          revalidatePath(`/compositions/${compositionId}`);
          return { success: true, data: { action: 'changed', vote_type: voteType } };
        }
      } else {
        await adminClient.from('composition_votes').insert({
          composition_id: compositionId,
          voter_ip: clientIp,
          vote_type: voteType,
        });
        revalidatePath(`/compositions/${compositionId}`);
        return { success: true, data: { action: 'voted', vote_type: voteType } };
      }
    }
  } catch (err) {
    console.error('조합 투표 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}

// ============================================================================
// voteTier — 티어 투표 서버 액션
// ============================================================================
export async function voteTier(
  characterId: string,
  contentType: string,
  tier: string
): Promise<ActionResult<{ action: string; tier: string }>> {
  try {
    if (!isValidUUID(characterId)) {
      return { success: false, error: '올바른 캐릭터 ID가 아닙니다.' };
    }

    if (!VALID_CONTENT_TAGS.includes(contentType as typeof VALID_CONTENT_TAGS[number])) {
      return { success: false, error: '유효하지 않은 콘텐츠 타입입니다.' };
    }

    if (!VALID_TIER_GRADES.includes(tier as typeof VALID_TIER_GRADES[number])) {
      return { success: false, error: '유효하지 않은 티어 등급입니다. (S/A/B/C/D)' };
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIp();

    // 캐릭터 존재 확인
    const { data: character } = await supabase
      .from('characters')
      .select('id')
      .eq('id', characterId)
      .single();

    if (!character) {
      return { success: false, error: '존재하지 않는 캐릭터입니다.' };
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // 회원 투표
      const { data: existingVote } = await adminClient
        .from('tier_votes')
        .select('id, tier')
        .eq('character_id', characterId)
        .eq('content_type', contentType)
        .eq('user_id', user.id)
        .single();

      if (existingVote) {
        if (existingVote.tier === tier) {
          return { success: true, data: { action: 'unchanged', tier } };
        }

        await adminClient
          .from('tier_votes')
          .update({ tier })
          .eq('id', existingVote.id);

        revalidatePath('/tier-list');
        return { success: true, data: { action: 'changed', tier } };
      } else {
        await adminClient.from('tier_votes').insert({
          character_id: characterId,
          content_type: contentType,
          user_id: user.id,
          tier,
        });

        revalidatePath('/tier-list');
        return { success: true, data: { action: 'voted', tier } };
      }
    } else {
      // 비회원 투표
      const { data: existingVote } = await adminClient
        .from('tier_votes')
        .select('id, tier')
        .eq('character_id', characterId)
        .eq('content_type', contentType)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      if (existingVote) {
        if (existingVote.tier === tier) {
          return { success: true, data: { action: 'unchanged', tier } };
        }

        await adminClient
          .from('tier_votes')
          .update({ tier })
          .eq('id', existingVote.id);

        revalidatePath('/tier-list');
        return { success: true, data: { action: 'changed', tier } };
      } else {
        await adminClient.from('tier_votes').insert({
          character_id: characterId,
          content_type: contentType,
          voter_ip: clientIp,
          tier,
        });

        revalidatePath('/tier-list');
        return { success: true, data: { action: 'voted', tier } };
      }
    }
  } catch (err) {
    console.error('티어 투표 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}
