'use server';

/**
 * 댓글 관련 서버 액션
 */

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/utils/ip';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { validateComment, isValidUUID } from '@/lib/utils/validation';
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

interface CreateCommentInput {
  content: string;
  parent_id?: string | null;
  author_nickname?: string | null;
  author_password?: string | null;
}

// ============================================================================
// createComment — 댓글 작성 서버 액션
// ============================================================================
export async function createComment(
  compositionId: string,
  input: CreateCommentInput
): Promise<ActionResult<{ id: string }>> {
  try {
    if (!isValidUUID(compositionId)) {
      return { success: false, error: '올바른 조합 ID가 아닙니다.' };
    }

    const supabase = createClient();
    const adminClient = createAdminClient();
    const clientIp = getClientIp();

    // Rate limiting
    if (!checkRateLimit(clientIp, 'create_comment', 5, 60 * 1000)) {
      return { success: false, error: '댓글 작성이 너무 빠릅니다. 잠시 후 다시 시도해주세요.' };
    }

    // 유효성 검증
    const validation = validateComment(input);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' ') };
    }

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

    // 대댓글 깊이 검증
    if (input.parent_id) {
      const { data: parentComment } = await supabase
        .from('comments')
        .select('id, parent_id')
        .eq('id', input.parent_id)
        .single();

      if (!parentComment) {
        return { success: false, error: '부모 댓글을 찾을 수 없습니다.' };
      }

      if (parentComment.parent_id !== null) {
        return { success: false, error: '대댓글은 1단계까지만 허용됩니다.' };
      }
    }

    // 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (!user && (!input.author_nickname || !input.author_password)) {
      return { success: false, error: '비회원은 닉네임과 비밀번호를 입력해야 합니다.' };
    }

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

    // 댓글 INSERT
    const { data: comment, error: insertError } = await adminClient
      .from('comments')
      .insert({
        composition_id: compositionId,
        parent_id: input.parent_id || null,
        user_id: user?.id || null,
        author_nickname: user ? null : input.author_nickname,
        author_password_hash: passwordHash,
        content: input.content,
      })
      .select('id')
      .single();

    if (insertError) {
      console.error('댓글 생성 오류:', insertError);
      if (insertError.message.includes('대댓글은 1단계까지만')) {
        return { success: false, error: '대댓글은 1단계까지만 허용됩니다.' };
      }
      return { success: false, error: '댓글 작성에 실패했습니다.' };
    }

    // 캐시 갱신
    revalidatePath(`/compositions/${compositionId}`);

    return { success: true, data: { id: comment.id } };
  } catch (err) {
    console.error('댓글 작성 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}

// ============================================================================
// deleteComment — 댓글 삭제 서버 액션 (soft delete)
// ============================================================================
export async function deleteComment(
  commentId: string,
  password?: string
): Promise<ActionResult> {
  try {
    if (!isValidUUID(commentId)) {
      return { success: false, error: '올바른 댓글 ID가 아닙니다.' };
    }

    const supabase = createClient();
    const adminClient = createAdminClient();

    // 기존 댓글 조회
    const { data: existing } = await adminClient
      .from('comments')
      .select('id, user_id, composition_id')
      .eq('id', commentId)
      .single();

    if (!existing) {
      return { success: false, error: '댓글을 찾을 수 없습니다.' };
    }

    // 권한 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (existing.user_id) {
      if (!user || user.id !== existing.user_id) {
        return { success: false, error: '본인의 댓글만 삭제할 수 있습니다.' };
      }
    } else {
      if (!password) {
        return { success: false, error: '비밀번호가 필요합니다.' };
      }

      const isValid = await verifyGuestPassword('comment', commentId, password);
      if (!isValid) {
        return { success: false, error: '비밀번호가 일치하지 않습니다.' };
      }
    }

    // soft delete
    const { error } = await adminClient
      .from('comments')
      .update({
        is_hidden: true,
        content: '삭제된 댓글입니다.',
      })
      .eq('id', commentId);

    if (error) {
      console.error('댓글 삭제 오류:', error);
      return { success: false, error: '댓글 삭제에 실패했습니다.' };
    }

    // 캐시 갱신
    revalidatePath(`/compositions/${existing.composition_id}`);

    return { success: true };
  } catch (err) {
    console.error('댓글 삭제 서버 액션 오류:', err);
    return { success: false, error: '서버 오류가 발생했습니다.' };
  }
}
