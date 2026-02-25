/**
 * 관리자 신고 처리 API
 * PUT /api/admin/reports/[id] — 신고 처리 (resolve/dismiss)
 */

import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isValidUUID } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// PUT — 신고 처리
// ============================================================================
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const reportId = params.id;

    if (!isValidUUID(reportId)) {
      return badRequest('올바른 신고 ID가 아닙니다.');
    }

    const adminClient = createAdminClient();

    // 요청 본문
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    const action = body.action as string;
    if (!['resolve', 'dismiss'].includes(action)) {
      return badRequest('action은 "resolve" 또는 "dismiss"여야 합니다.');
    }

    // 기존 신고 조회
    const { data: report, error: fetchError } = await adminClient
      .from('reports')
      .select('id, target_type, target_id, status')
      .eq('id', reportId)
      .single();

    if (fetchError || !report) {
      return notFound('신고를 찾을 수 없습니다.');
    }

    if (report.status !== 'pending') {
      return badRequest('이미 처리된 신고입니다.');
    }

    // 신고 상태 변경
    const newStatus = action === 'resolve' ? 'resolved' : 'dismissed';

    const { error: updateError } = await adminClient
      .from('reports')
      .update({ status: newStatus })
      .eq('id', reportId);

    if (updateError) {
      console.error('신고 처리 오류:', updateError);
      return serverError('신고 처리에 실패했습니다.');
    }

    // resolve인 경우 대상 콘텐츠 숨김 처리
    if (action === 'resolve') {
      if (report.target_type === 'composition') {
        const { error } = await adminClient
          .from('compositions')
          .update({ is_hidden: true })
          .eq('id', report.target_id);

        if (error) {
          console.error('조합 숨김 처리 오류:', error);
        }
      } else if (report.target_type === 'comment') {
        const { error } = await adminClient
          .from('comments')
          .update({ is_hidden: true, content: '관리자에 의해 삭제된 댓글입니다.' })
          .eq('id', report.target_id);

        if (error) {
          console.error('댓글 숨김 처리 오류:', error);
        }
      }
    }

    return successResponse({
      id: reportId,
      status: newStatus,
      message: action === 'resolve' ? '신고가 처리되어 대상이 숨김 처리되었습니다.' : '신고가 기각되었습니다.',
    });
  } catch (err) {
    console.error('신고 처리 API 오류:', err);
    return serverError();
  }
}
