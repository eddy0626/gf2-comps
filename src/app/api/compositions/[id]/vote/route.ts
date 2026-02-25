/**
 * 조합 투표 API
 * POST   /api/compositions/[id]/vote — 투표 (추천/비추천)
 * GET    /api/compositions/[id]/vote — 내 투표 상태 확인
 * DELETE /api/compositions/[id]/vote — 투표 취소
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { isValidUUID, VALID_VOTE_TYPES } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// POST — 투표 (추천/비추천)
// ============================================================================
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const compositionId = params.id;

    if (!isValidUUID(compositionId)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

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

    const voteType = body.vote_type as string;
    if (!VALID_VOTE_TYPES.includes(voteType as typeof VALID_VOTE_TYPES[number])) {
      return badRequest('투표 타입은 "up" 또는 "down"이어야 합니다.');
    }

    // 조합 존재 확인
    const { data: composition } = await supabase
      .from('compositions')
      .select('id')
      .eq('id', compositionId)
      .eq('is_hidden', false)
      .single();

    if (!composition) {
      return notFound('조합을 찾을 수 없습니다.');
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // ===== 회원 투표 =====
      // 기존 투표 확인
      const { data: existingVote } = await adminClient
        .from('composition_votes')
        .select('id, vote_type')
        .eq('composition_id', compositionId)
        .eq('user_id', user.id)
        .single();

      if (existingVote) {
        if (existingVote.vote_type === voteType) {
          // 같은 타입이면 투표 취소
          const { error } = await adminClient
            .from('composition_votes')
            .delete()
            .eq('id', existingVote.id);

          if (error) {
            console.error('투표 취소 오류:', error);
            return serverError('투표 취소에 실패했습니다.');
          }

          return successResponse({ action: 'cancelled', vote_type: null });
        } else {
          // 다른 타입이면 투표 변경
          const { error } = await adminClient
            .from('composition_votes')
            .update({ vote_type: voteType })
            .eq('id', existingVote.id);

          if (error) {
            console.error('투표 변경 오류:', error);
            return serverError('투표 변경에 실패했습니다.');
          }

          return successResponse({ action: 'changed', vote_type: voteType });
        }
      } else {
        // 새 투표
        const { error } = await adminClient
          .from('composition_votes')
          .insert({
            composition_id: compositionId,
            user_id: user.id,
            vote_type: voteType,
          });

        if (error) {
          console.error('투표 생성 오류:', error);
          return serverError('투표에 실패했습니다.');
        }

        return successResponse({ action: 'voted', vote_type: voteType }, 201);
      }
    } else {
      // ===== 비회원 투표 (IP 기반) =====
      // 기존 투표 확인
      const { data: existingVote } = await adminClient
        .from('composition_votes')
        .select('id, vote_type')
        .eq('composition_id', compositionId)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      if (existingVote) {
        if (existingVote.vote_type === voteType) {
          // 같은 타입이면 투표 취소
          const { error } = await adminClient
            .from('composition_votes')
            .delete()
            .eq('id', existingVote.id);

          if (error) {
            console.error('비회원 투표 취소 오류:', error);
            return serverError('투표 취소에 실패했습니다.');
          }

          return successResponse({ action: 'cancelled', vote_type: null });
        } else {
          // 다른 타입이면 투표 변경
          const { error } = await adminClient
            .from('composition_votes')
            .update({ vote_type: voteType })
            .eq('id', existingVote.id);

          if (error) {
            console.error('비회원 투표 변경 오류:', error);
            return serverError('투표 변경에 실패했습니다.');
          }

          return successResponse({ action: 'changed', vote_type: voteType });
        }
      } else {
        // 새 투표
        const { error } = await adminClient
          .from('composition_votes')
          .insert({
            composition_id: compositionId,
            voter_ip: clientIp,
            vote_type: voteType,
          });

        if (error) {
          console.error('비회원 투표 생성 오류:', error);
          return serverError('투표에 실패했습니다.');
        }

        return successResponse({ action: 'voted', vote_type: voteType }, 201);
      }
    }
  } catch (err) {
    console.error('투표 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// GET — 내 투표 상태 확인
// ============================================================================
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const compositionId = params.id;

    if (!isValidUUID(compositionId)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    let existingVote = null;

    if (user) {
      // 회원: user_id로 조회
      const { data } = await adminClient
        .from('composition_votes')
        .select('id, vote_type, created_at')
        .eq('composition_id', compositionId)
        .eq('user_id', user.id)
        .single();

      existingVote = data;
    } else {
      // 비회원: IP로 조회
      const { data } = await adminClient
        .from('composition_votes')
        .select('id, vote_type, created_at')
        .eq('composition_id', compositionId)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      existingVote = data;
    }

    return successResponse({
      voted: !!existingVote,
      vote_type: existingVote?.vote_type || null,
    });
  } catch (err) {
    console.error('투표 상태 확인 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// DELETE — 투표 취소
// ============================================================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const compositionId = params.id;

    if (!isValidUUID(compositionId)) {
      return badRequest('올바른 조합 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      const { error } = await adminClient
        .from('composition_votes')
        .delete()
        .eq('composition_id', compositionId)
        .eq('user_id', user.id);

      if (error) {
        console.error('투표 취소 오류:', error);
        return serverError('투표 취소에 실패했습니다.');
      }
    } else {
      const { error } = await adminClient
        .from('composition_votes')
        .delete()
        .eq('composition_id', compositionId)
        .eq('voter_ip', clientIp)
        .is('user_id', null);

      if (error) {
        console.error('비회원 투표 취소 오류:', error);
        return serverError('투표 취소에 실패했습니다.');
      }
    }

    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('투표 취소 API 오류:', err);
    return serverError();
  }
}
