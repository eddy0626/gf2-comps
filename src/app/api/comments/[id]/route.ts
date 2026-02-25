/**
 * 댓글 수정/삭제 API
 * PUT    /api/comments/[id] — 댓글 수정
 * DELETE /api/comments/[id] — 댓글 삭제 (soft delete)
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isValidUUID } from '@/lib/utils/validation';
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
// PUT — 댓글 수정
// ============================================================================
export async function PUT(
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

    // 요청 본문
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    const content = body.content as string;
    if (!content || content.length < 1 || content.length > 2000) {
      return badRequest('댓글은 1~2,000자 이내여야 합니다.');
    }

    // 기존 댓글 조회
    const { data: existing, error: fetchError } = await adminClient
      .from('comments')
      .select('id, user_id, author_password_hash')
      .eq('id', commentId)
      .single();

    if (fetchError || !existing) {
      return notFound('댓글을 찾을 수 없습니다.');
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.user_id) {
      // 회원 댓글: user_id 매칭
      if (!user || user.id !== existing.user_id) {
        return forbidden('본인의 댓글만 수정할 수 있습니다.');
      }
    } else {
      // 비회원 댓글: 비밀번호 검증
      const password = body.author_password as string;
      if (!password) {
        return unauthorized('비회원 댓글 수정 시 비밀번호가 필요합니다.');
      }

      const isValid = await verifyGuestPassword('comment', commentId, password);
      if (!isValid) {
        return forbidden('비밀번호가 일치하지 않습니다.');
      }
    }

    // 댓글 수정
    const { data: updated, error: updateError } = await adminClient
      .from('comments')
      .update({ content })
      .eq('id', commentId)
      .select('id, content, updated_at')
      .single();

    if (updateError) {
      console.error('댓글 수정 오류:', updateError);
      return serverError('댓글 수정에 실패했습니다.');
    }

    return successResponse(updated);
  } catch (err) {
    console.error('댓글 수정 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// DELETE — 댓글 삭제 (soft delete: is_hidden = true)
// ============================================================================
export async function DELETE(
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

    // 기존 댓글 조회
    const { data: existing, error: fetchError } = await adminClient
      .from('comments')
      .select('id, user_id, author_password_hash')
      .eq('id', commentId)
      .single();

    if (fetchError || !existing) {
      return notFound('댓글을 찾을 수 없습니다.');
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.user_id) {
      // 회원 댓글
      if (!user || user.id !== existing.user_id) {
        return forbidden('본인의 댓글만 삭제할 수 있습니다.');
      }
    } else {
      // 비회원 댓글: 비밀번호 검증
      let body: Record<string, unknown> = {};
      try {
        body = await request.json();
      } catch {
        return badRequest('비회원 댓글 삭제 시 비밀번호가 필요합니다.');
      }

      const password = body.author_password as string;
      if (!password) {
        return unauthorized('비회원 댓글 삭제 시 비밀번호가 필요합니다.');
      }

      const isValid = await verifyGuestPassword('comment', commentId, password);
      if (!isValid) {
        return forbidden('비밀번호가 일치하지 않습니다.');
      }
    }

    // soft delete: is_hidden = true, 내용 마스킹
    const { error: updateError } = await adminClient
      .from('comments')
      .update({
        is_hidden: true,
        content: '삭제된 댓글입니다.',
      })
      .eq('id', commentId);

    if (updateError) {
      console.error('댓글 삭제 오류:', updateError);
      return serverError('댓글 삭제에 실패했습니다.');
    }

    return new Response(null, { status: 204 });
  } catch (err) {
    console.error('댓글 삭제 API 오류:', err);
    return serverError();
  }
}
