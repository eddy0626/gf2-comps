/**
 * 유저 프로필 API
 * GET /api/users/me — 내 프로필 조회
 * PUT /api/users/me — 프로필 수정
 */

import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  successResponse,
  badRequest,
  unauthorized,
  notFound,
  serverError,
} from '@/lib/utils/api-response';

// ============================================================================
// GET — 내 프로필 조회
// ============================================================================
export async function GET() {
  try {
    const supabase = createClient();

    // 현재 유저 확인
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return unauthorized();
    }

    // 프로필 조회 + 뱃지 정보
    const { data: profile, error } = await supabase
      .from('profiles')
      .select(`
        id,
        nickname,
        avatar_url,
        badge_ids,
        total_compositions,
        total_upvotes_received,
        activity_level,
        created_at,
        updated_at
      `)
      .eq('id', user.id)
      .single();

    if (error || !profile) {
      return notFound('프로필을 찾을 수 없습니다.');
    }

    // 뱃지 상세 정보 조회
    let badges: unknown[] = [];
    if (profile.badge_ids && profile.badge_ids.length > 0) {
      const { data: badgeData } = await supabase
        .from('badges')
        .select('*')
        .in('id', profile.badge_ids);

      badges = badgeData || [];
    }

    // 내가 등록한 조합 목록 (최신 10개)
    const { data: myCompositions } = await supabase
      .from('compositions')
      .select(`
        id,
        title,
        upvote_count,
        downvote_count,
        view_count,
        created_at,
        composition_tags (tag)
      `)
      .eq('author_user_id', user.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .limit(10);

    return successResponse({
      ...profile,
      email: user.email,
      badges,
      recent_compositions: myCompositions || [],
    });
  } catch (err) {
    console.error('프로필 조회 API 오류:', err);
    return serverError();
  }
}

// ============================================================================
// PUT — 프로필 수정 (닉네임, 아바타)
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

    const updateData: Record<string, unknown> = {};

    // 닉네임 수정
    if (body.nickname !== undefined) {
      const nickname = body.nickname as string;
      if (!nickname || nickname.length < 1 || nickname.length > 30) {
        return badRequest('닉네임은 1~30자 이내여야 합니다.');
      }
      updateData.nickname = nickname;
    }

    // 아바타 URL 수정
    if (body.avatar_url !== undefined) {
      updateData.avatar_url = body.avatar_url as string | null;
    }

    if (Object.keys(updateData).length === 0) {
      return badRequest('수정할 정보가 없습니다.');
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id)
      .select('id, nickname, avatar_url, updated_at')
      .single();

    if (error) {
      console.error('프로필 수정 오류:', error);
      return serverError('프로필 수정에 실패했습니다.');
    }

    return successResponse(updated);
  } catch (err) {
    console.error('프로필 수정 API 오류:', err);
    return serverError();
  }
}
