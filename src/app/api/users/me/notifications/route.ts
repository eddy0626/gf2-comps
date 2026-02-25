/**
 * 알림 API
 * GET /api/users/me/notifications — 알림 목록
 * PUT /api/users/me/notifications — 알림 읽음 처리 (bulk)
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isValidUUID, parsePaginationParams } from '@/lib/utils/validation';
import {
  successResponse,
  badRequest,
  unauthorized,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 알림 목록 조회
// ============================================================================
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return unauthorized();
    }

    const { searchParams } = new URL(request.url);
    const { page, limit, offset } = parsePaginationParams(searchParams);
    const unreadOnly = searchParams.get('unread_only') === 'true';

    let query = supabase
      .from('notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error('알림 목록 조회 오류:', error);
      return serverError('알림을 불러오는 중 오류가 발생했습니다.');
    }

    // 읽지 않은 알림 수 별도 조회
    const { count: unreadCount } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    return successResponse(
      {
        notifications: data || [],
        unread_count: unreadCount || 0,
      },
      200,
      { total: count || 0, page, limit }
    );
  } catch (err) {
    console.error('알림 목록 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// PUT — 알림 읽음 처리 (bulk)
// ============================================================================
export async function PUT(request: NextRequest) {
  try {
    const supabase = createClient();

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return unauthorized();
    }

    // 요청 본문
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return badRequest('올바른 JSON 형식이 아닙니다.');
    }

    // notification_ids가 있으면 특정 알림만, 없으면 전체 읽음 처리
    const notificationIds = body.notification_ids as string[] | undefined;

    if (notificationIds) {
      // 특정 알림 읽음 처리
      for (const id of notificationIds) {
        if (!isValidUUID(id)) {
          return badRequest('올바른 알림 ID가 아닙니다.');
        }
      }

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .in('id', notificationIds);

      if (error) {
        console.error('알림 읽음 처리 오류:', error);
        return serverError('알림 읽음 처리에 실패했습니다.');
      }

      return successResponse({
        updated_count: notificationIds.length,
        message: '선택한 알림을 읽음 처리했습니다.',
      });
    } else {
      // 전체 읽음 처리
      const { error, count } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false)
        .select('*', { count: 'exact', head: true });

      if (error) {
        console.error('전체 알림 읽음 처리 오류:', error);
        return serverError('알림 읽음 처리에 실패했습니다.');
      }

      return successResponse({
        updated_count: count || 0,
        message: '모든 알림을 읽음 처리했습니다.',
      });
    }
  } catch (err) {
    console.error('알림 읽음 처리 API 오류:', err);
    return serverError();
  }
}
