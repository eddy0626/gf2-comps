/**
 * Supabase 관리자 클라이언트
 * service_role 키를 사용하여 RLS를 우회할 수 있는 클라이언트
 * 서버 사이드에서만 사용 (절대 클라이언트에 노출하지 말 것)
 */

import { createClient } from '@supabase/supabase-js';

export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase 관리자 환경 변수가 설정되지 않았습니다.');
  }

  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
