/**
 * 조합 댓글 API
 * GET  /api/compositions/[id]/comments — 댓글 목록
 * POST /api/compositions/[id]/comments — 댓글 작성
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { validateComment, isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  notFound,
  rateLimited,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 댓글 목록 조회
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
    const { searchParams } = new URL(request.url);

    const sort = searchParams.get('sort') || 'recent'; // 'recent' | 'votes'

    // 최상위 댓글 조회 (parent_id IS NULL)
    let query = supabase
      .from('comments')
      .select(`
        id,
        composition_id,
        parent_id,
        user_id,
        author_nickname,
        content,
        upvote_count,
        is_hidden,
        created_at,
        updated_at,
        profiles:user_id (
          nickname,
          avatar_url,
          activity_level
        ),
        replies:comments!parent_id (
          id,
          composition_id,
          parent_id,
          user_id,
          author_nickname,
          content,
          upvote_count,
          is_hidden,
          created_at,
          updated_at,
          profiles:user_id (
            nickname,
            avatar_url,
            activity_level
          )
        )
      `)
      .eq('composition_id', compositionId)
      .is('parent_id', null)
      .eq('is_hidden', false);

    // 정렬
    if (sort === 'votes') {
      query = query.order('upvote_count', { ascending: false })
                   .order('created_at', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: true });
    }

    const { data, error } = await query;

    if (error) {
      console.error('댓글 목록 조회 오류:', error);
      return serverError('댓글을 불러오는 중 오류가 발생했습니다.');
    }

    return successResponse(data || []);
  } catch (err) {
    console.error('댓글 목록 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// POST — 댓글 작성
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

    // Rate limiting: IP당 1분에 5개
    if (!checkRateLimit(clientIp, 'create_comment', 5, 60 * 1000)) {
      return rateLimited('댓글 작성이 너무 빠릅니다. 잠시 후 다시 시도해주세요.');
    }

    // 요청 본문 파싱
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    // 유효성 검증
    const validation = validateComment(body);
    if (!validation.valid) {
      return badRequest(validation.errors.join(' '));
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

    // 대댓글 깊이 검증 (parent_id가 있는 경우)
    if (body.parent_id) {
      const { data: parentComment } = await supabase
        .from('comments')
        .select('id, parent_id')
        .eq('id', body.parent_id as string)
        .single();

      if (!parentComment) {
        return notFound('부모 댓글을 찾을 수 없습니다.');
      }

      // 부모 댓글이 이미 대댓글이면 거부
      if (parentComment.parent_id !== null) {
        return badRequest('대댓글은 1단계까지만 허용됩니다.');
      }
    }

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    // 비회원인 경우 닉네임/비밀번호 필수
    if (!user) {
      if (!body.author_nickname || !body.author_password) {
        return badRequest('비회원은 닉네임과 비밀번호를 입력해야 합니다.');
      }
    }

    // 비회원 비밀번호 해시 생성
    let passwordHash: string | null = null;
    if (!user && body.author_password) {
      const { data: hashData, error: hashError } = await adminClient.rpc('fn_hash_password', {
        p_password: body.author_password as string,
      });

      if (hashError) {
        console.error('비밀번호 해시 생성 실패:', hashError);
        return serverError('비밀번호 처리 중 오류가 발생했습니다.');
      }
      passwordHash = hashData;
    }

    // 댓글 INSERT
    const commentData = {
      composition_id: compositionId,
      parent_id: (body.parent_id as string) || null,
      user_id: user?.id || null,
      author_nickname: user ? null : (body.author_nickname as string),
      author_password_hash: passwordHash,
      content: body.content as string,
    };

    const { data: comment, error: insertError } = await adminClient
      .from('comments')
      .insert(commentData)
      .select('id, content, created_at')
      .single();

    if (insertError) {
      console.error('댓글 생성 오류:', insertError);
      // 대댓글 깊이 제한 트리거 에러 처리
      if (insertError.message.includes('대댓글은 1단계까지만')) {
        return badRequest('대댓글은 1단계까지만 허용됩니다.');
      }
      return serverError('댓글 작성에 실패했습니다.');
    }

    return successResponse(comment, 201);
  } catch (err) {
    console.error('댓글 작성 API 오류:', err);
    return serverError();
  }
}
