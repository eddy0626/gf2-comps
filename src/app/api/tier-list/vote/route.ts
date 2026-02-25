/**
 * 티어 투표 API
 * POST /api/tier-list/vote — 티어 투표
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { isValidUUID, VALID_CONTENT_TAGS, VALID_TIER_GRADES } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// POST — 티어 투표 (upsert)
// ============================================================================
export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // 요청 본문
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    const { character_id, content_type, tier } = body as {
      character_id?: string;
      content_type?: string;
      tier?: string;
    };

    // 유효성 검증
    if (!character_id || !isValidUUID(character_id)) {
      return badRequest('올바른 캐릭터 ID가 필요합니다.');
    }

    if (!content_type || !VALID_CONTENT_TAGS.includes(content_type as typeof VALID_CONTENT_TAGS[number])) {
      return badRequest('유효하지 않은 콘텐츠 타입입니다.');
    }

    if (!tier || !VALID_TIER_GRADES.includes(tier as typeof VALID_TIER_GRADES[number])) {
      return badRequest('유효하지 않은 티어 등급입니다. (S/A/B/C/D)');
    }

    // 캐릭터 존재 확인
    const { data: character } = await supabase
      .from('characters')
      .select('id')
      .eq('id', character_id)
      .single();

    if (!character) {
      return badRequest('존재하지 않는 캐릭터입니다.');
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // ===== 회원 투표 =====
      // 기존 투표 확인
      const { data: existingVote } = await adminClient
        .from('tier_votes')
        .select('id, tier')
        .eq('character_id', character_id)
        .eq('content_type', content_type)
        .eq('user_id', user.id)
        .single();

      if (existingVote) {
        // 이미 투표한 경우 변경
        if (existingVote.tier === tier) {
          return successResponse({
            action: 'unchanged',
            tier,
            message: '이미 같은 티어에 투표하셨습니다.',
          });
        }

        const { error } = await adminClient
          .from('tier_votes')
          .update({ tier })
          .eq('id', existingVote.id);

        if (error) {
          console.error('티어 투표 변경 오류:', error);
          return serverError('티어 투표 변경에 실패했습니다.');
        }

        return successResponse({ action: 'changed', tier });
      } else {
        // 새 투표
        const { error } = await adminClient
          .from('tier_votes')
          .insert({
            character_id,
            content_type,
            user_id: user.id,
            tier,
          });

        if (error) {
          console.error('티어 투표 생성 오류:', error);
          return serverError('티어 투표에 실패했습니다.');
        }

        return successResponse({ action: 'voted', tier }, 201);
      }
    } else {
      // ===== 비회원 투표 (IP 기반) =====
      const { data: existingVote } = await adminClient
        .from('tier_votes')
        .select('id, tier')
        .eq('character_id', character_id)
        .eq('content_type', content_type)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      if (existingVote) {
        if (existingVote.tier === tier) {
          return successResponse({
            action: 'unchanged',
            tier,
            message: '이미 같은 티어에 투표하셨습니다.',
          });
        }

        const { error } = await adminClient
          .from('tier_votes')
          .update({ tier })
          .eq('id', existingVote.id);

        if (error) {
          console.error('비회원 티어 투표 변경 오류:', error);
          return serverError('티어 투표 변경에 실패했습니다.');
        }

        return successResponse({ action: 'changed', tier });
      } else {
        const { error } = await adminClient
          .from('tier_votes')
          .insert({
            character_id,
            content_type,
            voter_ip: clientIp,
            tier,
          });

        if (error) {
          console.error('비회원 티어 투표 생성 오류:', error);
          return serverError('티어 투표에 실패했습니다.');
        }

        return successResponse({ action: 'voted', tier }, 201);
      }
    }
  } catch (err) {
    console.error('티어 투표 API 오류:', err);
    return serverError();
  }
}
