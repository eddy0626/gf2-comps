/**
 * 관리자 신고 목록 API
 * GET /api/admin/reports — 신고 목록 조회
 */

import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { parsePaginationParams } from '@/lib/utils/validation';
import {
  successResponse,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 신고 목록 조회 (관리자 전용)
// 참고: 실제 환경에서는 관리자 인증 미들웨어 필요
// 현재는 service_role 키를 통해 RLS를 우회하여 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const adminClient = createAdminClient();
    const { searchParams } = new URL(request.url);
    const { page, limit, offset } = parsePaginationParams(searchParams);

    const status = searchParams.get('status') || 'pending';
    const targetType = searchParams.get('target_type');

    let query = adminClient
      .from('reports')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // 상태 필터
    if (status) {
      query = query.eq('status', status);
    }

    // 대상 타입 필터
    if (targetType) {
      query = query.eq('target_type', targetType);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error('신고 목록 조회 오류:', error);
      return serverError('신고 목록을 불러오는 중 오류가 발생했습니다.');
    }

    return successResponse(data || [], 200, {
      total: count || 0,
      page,
      limit,
    });
  } catch (err) {
    console.error('신고 목록 API 오류:', err);
    return serverError();
  }
}
