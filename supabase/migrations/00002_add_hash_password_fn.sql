-- ============================================================================
-- 비밀번호 해시 생성 함수
-- API에서 비회원 비밀번호를 해시화할 때 사용
-- ============================================================================

CREATE OR REPLACE FUNCTION fn_hash_password(p_password TEXT)
RETURNS TEXT AS $$
BEGIN
  RETURN crypt(p_password, gen_salt('bf'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
