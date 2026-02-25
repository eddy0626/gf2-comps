/**
 * 댓글 신고 API
 * POST /api/comments/[id]/report — 댓글 신고
 */

import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIpFromRequest } from '@/lib/utils/ip';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import { isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  rateLimited,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// POST — 댓글 신고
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

    const adminClient = createAdminClient();
    const clientIp = getClientIpFromRequest(request);

    // Rate limiting: IP당 5분에 3건
    if (!checkRateLimit(clientIp, 'report', 3, 5 * 60 * 1000)) {
      return rateLimited('신고가 너무 많습니다. 잠시 후 다시 시도해주세요.');
    }

    // 요청 본문
    let body: Record<string, unknown> = {};
    try {
      body = await request.json();
    } catch {
      // 사유 없이 신고할 수 있음
    }

    const reason = (body.reason as string) || null;

    // 이미 같은 IP에서 같은 댓글을 신고했는지 확인
    const { data: existingReport } = await adminClient
      .from('reports')
      .select('id')
      .eq('target_type', 'comment')
      .eq('target_id', commentId)
      .eq('reporter_ip', clientIp)
      .single();

    if (existingReport) {
      return badRequest('이미 신고한 댓글입니다.');
    }

    // 신고 INSERT
    const { data: report, error } = await adminClient
      .from('reports')
      .insert({
        target_type: 'comment',
        target_id: commentId,
        reporter_ip: clientIp,
        reason,
      })
      .select('id')
      .single();

    if (error) {
      console.error('댓글 신고 오류:', error);
      return serverError('신고 등록에 실패했습니다.');
    }

    return successResponse({ id: report.id, message: '신고가 접수되었습니다.' }, 201);
  } catch (err) {
    console.error('댓글 신고 API 오류:', err);
    return serverError();
  }
}
