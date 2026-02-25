/**
 * 비회원 비밀번호 해싱/검증 유틸리티
 * Supabase RPC fn_verify_guest_password 호출
 */

import { createClient } from '@/lib/supabase/server';

/**
 * 비회원 비밀번호 검증
 * DB의 fn_verify_guest_password RPC 함수를 호출하여 검증
 * @param targetType - 'composition' 또는 'comment'
 * @param targetId - 대상 엔티티 ID
 * @param password - 검증할 비밀번호 (평문)
 * @returns 비밀번호 일치 여부
 */
export async function verifyGuestPassword(
  targetType: 'composition' | 'comment',
  targetId: string,
  password: string
): Promise<boolean> {
  const supabase = createClient();

  const { data, error } = await supabase.rpc('fn_verify_guest_password', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_password: password,
  });

  if (error) {
    console.error('비밀번호 검증 오류:', error);
    return false;
  }

  return data === true;
}

/**
 * 비밀번호 해시 생성 (pgcrypto의 crypt 함수 사용)
 * INSERT 시 DB에서 직접 해시하도록 SQL 표현식 반환
 * 주의: Supabase JS 클라이언트에서는 직접 crypt() 호출이 어려우므로
 * RPC 함수를 통해 해시를 생성합니다.
 */
export async function hashPassword(password: string): Promise<string | null> {
  const supabase = createClient();

  // pgcrypto를 사용하여 bcrypt 해시 생성하는 RPC 호출
  // 이 함수가 DB에 없으면 아래의 폴백 사용
  const { data, error } = await supabase.rpc('fn_hash_password', {
    p_password: password,
  });

  if (error) {
    // fn_hash_password가 없는 경우, SQL 직접 실행으로 폴백
    // service_role 클라이언트 사용 필요
    console.error('해시 생성 RPC 오류:', error);
    return null;
  }

  return data as string;
}
