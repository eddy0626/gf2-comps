/**
 * OAuth 콜백 처리
 * GET /api/auth/callback — Supabase Auth OAuth 콜백
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// ============================================================================
// GET — OAuth 콜백 처리 (Google, Kakao, Discord)
// ============================================================================
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const supabase = createClient();

    // OAuth 인증 코드를 세션으로 교환
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // 프로필 자동 생성 확인
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        // 프로필이 없으면 자동 생성
        const { data: profile } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .single();

        if (!profile) {
          // 소셜 로그인 정보에서 닉네임 추출
          const nickname =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split('@')[0] ||
            '유저';

          const avatarUrl = user.user_metadata?.avatar_url || null;

          await supabase.from('profiles').insert({
            id: user.id,
            nickname: nickname.slice(0, 30), // 30자 제한
            avatar_url: avatarUrl,
          });
        }
      }

      // 인증 성공 → 리다이렉트
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // 인증 실패 → 에러 페이지로 리다이렉트
  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
