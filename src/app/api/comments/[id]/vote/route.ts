/**
 * 댓글 추천 API
 * POST /api/comments/[id]/vote — 댓글 추천 (토글)
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// POST — 댓글 추천 (토글 방식: 이미 추천했으면 취소)
// ============================================================================
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const commentId = params.id;

    if (!isValidUUID(commentId)) {
      return badRequest('올바른 댓글 ID가 아닙니다.');
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // 댓글 존재 확인
    const { data: comment } = await supabase
      .from('comments')
      .select('id')
      .eq('id', commentId)
      .eq('is_hidden', false)
      .single();

    if (!comment) {
      return notFound('댓글을 찾을 수 없습니다.');
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      // 회원: user_id 기반 중복 체크
      const { data: existingVote } = await adminClient
        .from('comment_votes')
        .select('id')
        .eq('comment_id', commentId)
        .eq('user_id', user.id)
        .single();

      if (existingVote) {
        // 이미 추천했으면 취소
        const { error } = await adminClient
          .from('comment_votes')
          .delete()
          .eq('id', existingVote.id);

        if (error) {
          console.error('댓글 추천 취소 오류:', error);
          return serverError('추천 취소에 실패했습니다.');
        }

        return successResponse({ action: 'cancelled', voted: false });
      } else {
        // 새 추천
        const { error } = await adminClient
          .from('comment_votes')
          .insert({
            comment_id: commentId,
            user_id: user.id,
          });

        if (error) {
          console.error('댓글 추천 오류:', error);
          return serverError('추천에 실패했습니다.');
        }

        return successResponse({ action: 'voted', voted: true }, 201);
      }
    } else {
      // 비회원: IP 기반 중복 체크
      const { data: existingVote } = await adminClient
        .from('comment_votes')
        .select('id')
        .eq('comment_id', commentId)
        .eq('voter_ip', clientIp)
        .is('user_id', null)
        .single();

      if (existingVote) {
        // 이미 추천했으면 취소
        const { error } = await adminClient
          .from('comment_votes')
          .delete()
          .eq('id', existingVote.id);

        if (error) {
          console.error('비회원 댓글 추천 취소 오류:', error);
          return serverError('추천 취소에 실패했습니다.');
        }

        return successResponse({ action: 'cancelled', voted: false });
      } else {
        // 새 추천
        const { error } = await adminClient
          .from('comment_votes')
          .insert({
            comment_id: commentId,
            voter_ip: clientIp,
          });

        if (error) {
          console.error('비회원 댓글 추천 오류:', error);
          return serverError('추천에 실패했습니다.');
        }

        return successResponse({ action: 'voted', voted: true }, 201);
      }
    }
  } catch (err) {
    console.error('댓글 추천 API 오류:', err);
    return serverError();
  }
}
