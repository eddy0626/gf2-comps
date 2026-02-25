-- ============================================================================
-- GF2 Comps - 초기 시드 데이터
-- 설명: 게임 패치, 뱃지, 테스트용 캐릭터/무기 데이터
-- ============================================================================

-- ============================================================================
-- 1. 게임 패치 정보
-- ============================================================================
INSERT INTO game_patches (version, name, release_date, is_current) VALUES
  ('1.0.0', '정식 런칭', '2024-11-21', false),
  ('1.1.0', '겨울의 서약', '2025-01-09', false),
  ('1.2.0', '봄의 기약', '2025-03-06', false),
  ('1.3.0', '여름의 항해', '2025-05-08', false),
  ('1.4.0', '가을의 수확', '2025-07-10', true);

-- ============================================================================
-- 2. 뱃지 (게이미피케이션)
-- ============================================================================
INSERT INTO badges (name, description, icon_url, condition_type, condition_value) VALUES
  -- 조합 등록 관련
  ('첫 걸음', '첫 번째 조합을 등록했습니다', '/badges/first-step.svg', 'first_composition', 1),
  ('조합 수집가', '10개의 조합을 등록했습니다', '/badges/collector-10.svg', 'total_compositions', 10),
  ('조합 마스터', '50개의 조합을 등록했습니다', '/badges/master-50.svg', 'total_compositions', 50),
  ('조합 레전드', '100개의 조합을 등록했습니다', '/badges/legend-100.svg', 'total_compositions', 100),

  -- 추천 관련
  ('인기인', '추천을 10개 받았습니다', '/badges/popular-10.svg', 'total_upvotes_received', 10),
  ('스타 빌더', '추천을 50개 받았습니다', '/badges/star-50.svg', 'total_upvotes_received', 50),
  ('전설의 빌더', '추천을 100개 받았습니다', '/badges/legend-builder-100.svg', 'total_upvotes_received', 100),
  ('갓빌더', '추천을 500개 받았습니다', '/badges/god-builder-500.svg', 'total_upvotes_received', 500),

  -- 활동 관련
  ('수다쟁이', '댓글을 50개 작성했습니다', '/badges/chatter-50.svg', 'total_comments', 50),
  ('티어 심사관', '티어 투표에 참여했습니다', '/badges/tier-judge.svg', 'tier_voter', 1);

-- ============================================================================
-- 3. 테스트용 캐릭터 데이터
-- 소녀전선2: 망명 실제 캐릭터 기반
-- ============================================================================

-- 수오미 (Suomi) - 방벽/탱커, 빙결, 정예
INSERT INTO characters (id, name_ko, name_en, name_cn, class, phase_type, rarity, stats, image_url, thumbnail_url)
VALUES (
  'a0000001-0001-4000-8000-000000000001',
  '수오미',
  'Suomi',
  '索米',
  'bulwark',
  'freeze',
  'elite',
  '{
    "hp": 12500,
    "atk": 480,
    "def": 850,
    "crit_rate": 5.0,
    "crit_dmg": 120.0
  }'::jsonb,
  '/characters/suomi/full.webp',
  '/characters/suomi/thumb.webp'
);

-- 경구 (Qiongjiu) - 보초/딜러, 연소, 정예
INSERT INTO characters (id, name_ko, name_en, name_cn, class, phase_type, rarity, stats, image_url, thumbnail_url)
VALUES (
  'a0000001-0001-4000-8000-000000000002',
  '경구',
  'Qiongjiu',
  '琼玖',
  'sentinel',
  'burn',
  'elite',
  '{
    "hp": 8200,
    "atk": 1250,
    "def": 420,
    "crit_rate": 25.0,
    "crit_dmg": 180.0
  }'::jsonb,
  '/characters/qiongjiu/full.webp',
  '/characters/qiongjiu/thumb.webp'
);

-- 클루카이 (Clukay) - 보초/딜러, 전도, 정예
INSERT INTO characters (id, name_ko, name_en, name_cn, class, phase_type, rarity, stats, image_url, thumbnail_url)
VALUES (
  'a0000001-0001-4000-8000-000000000003',
  '클루카이',
  'Clukay',
  '珂琉珂',
  'sentinel',
  'electric',
  'elite',
  '{
    "hp": 7800,
    "atk": 1350,
    "def": 380,
    "crit_rate": 28.0,
    "crit_dmg": 195.0
  }'::jsonb,
  '/characters/clukay/full.webp',
  '/characters/clukay/thumb.webp'
);

-- 마키아토 (Macchiato) - 지원, 산성, 정예
INSERT INTO characters (id, name_ko, name_en, name_cn, class, phase_type, rarity, stats, image_url, thumbnail_url)
VALUES (
  'a0000001-0001-4000-8000-000000000004',
  '마키아토',
  'Macchiato',
  '玛奇朵',
  'support',
  'corrosion',
  'elite',
  '{
    "hp": 9100,
    "atk": 680,
    "def": 520,
    "crit_rate": 8.0,
    "crit_dmg": 130.0
  }'::jsonb,
  '/characters/macchiato/full.webp',
  '/characters/macchiato/thumb.webp'
);

-- 토로로 (Tololo) - 선봉/척후, 탁류, 표준
INSERT INTO characters (id, name_ko, name_en, name_cn, class, phase_type, rarity, stats, image_url, thumbnail_url)
VALUES (
  'a0000001-0001-4000-8000-000000000005',
  '토로로',
  'Tololo',
  '托洛洛',
  'vanguard',
  'hydro',
  'standard',
  '{
    "hp": 8800,
    "atk": 920,
    "def": 580,
    "crit_rate": 15.0,
    "crit_dmg": 150.0
  }'::jsonb,
  '/characters/tololo/full.webp',
  '/characters/tololo/thumb.webp'
);

-- ============================================================================
-- 4. 테스트용 캐릭터 스킬 데이터
-- ============================================================================

-- 수오미 스킬
INSERT INTO character_skills (character_id, name, description, skill_type, icon_url) VALUES
  ('a0000001-0001-4000-8000-000000000001', '빙벽 전개', '전방에 빙벽을 생성하여 아군을 보호합니다.', 'active', '/skills/suomi/active.webp'),
  ('a0000001-0001-4000-8000-000000000001', '서리 갑옷', '피격 시 일정 확률로 방어력이 증가합니다.', 'passive', '/skills/suomi/passive.webp'),
  ('a0000001-0001-4000-8000-000000000001', '절대 영도', '넓은 범위에 빙결 피해를 입히고 적을 빙결시킵니다.', 'ultimate', '/skills/suomi/ultimate.webp');

-- 경구 스킬
INSERT INTO character_skills (character_id, name, description, skill_type, icon_url) VALUES
  ('a0000001-0001-4000-8000-000000000002', '폭염 사격', '연소 속성의 강력한 사격을 가합니다.', 'active', '/skills/qiongjiu/active.webp'),
  ('a0000001-0001-4000-8000-000000000002', '열기 축적', '공격 시 열기를 축적하여 치명타 확률이 증가합니다.', 'passive', '/skills/qiongjiu/passive.webp'),
  ('a0000001-0001-4000-8000-000000000002', '작열의 선고', '최대 축적된 열기를 방출하여 광역 연소 피해를 입힙니다.', 'ultimate', '/skills/qiongjiu/ultimate.webp');

-- 클루카이 스킬
INSERT INTO character_skills (character_id, name, description, skill_type, icon_url) VALUES
  ('a0000001-0001-4000-8000-000000000003', '전격 연사', '전도 속성 탄환을 연속 발사합니다.', 'active', '/skills/clukay/active.webp'),
  ('a0000001-0001-4000-8000-000000000003', '전하 과부하', '적이 전도 상태일 때 추가 피해를 입힙니다.', 'passive', '/skills/clukay/passive.webp'),
  ('a0000001-0001-4000-8000-000000000003', '번개 폭풍', '범위 내 모든 적에게 전도 피해를 입힙니다.', 'ultimate', '/skills/clukay/ultimate.webp');

-- ============================================================================
-- 5. 테스트용 무기 데이터
-- ============================================================================

-- 수오미 전용 무기
INSERT INTO weapons (id, name_ko, name_en, type, rarity, stats, image_url, character_id) VALUES
  ('b0000001-0001-4000-8000-000000000001',
   '서리꽃의 맹세',
   'Oath of Frost Flower',
   '기관단총',
   'elite',
   '{"atk": 120, "def": 80, "hp_bonus": 15.0}'::jsonb,
   '/weapons/frost-oath.webp',
   'a0000001-0001-4000-8000-000000000001');

-- 경구 전용 무기
INSERT INTO weapons (id, name_ko, name_en, type, rarity, stats, image_url, character_id) VALUES
  ('b0000001-0001-4000-8000-000000000002',
   '작열의 심판',
   'Blazing Judgment',
   '저격소총',
   'elite',
   '{"atk": 280, "crit_rate": 12.0, "crit_dmg": 25.0}'::jsonb,
   '/weapons/blazing-judgment.webp',
   'a0000001-0001-4000-8000-000000000002');

-- 클루카이 전용 무기
INSERT INTO weapons (id, name_ko, name_en, type, rarity, stats, image_url, character_id) VALUES
  ('b0000001-0001-4000-8000-000000000003',
   '번개의 심장',
   'Heart of Lightning',
   '돌격소총',
   'elite',
   '{"atk": 240, "crit_rate": 15.0, "electric_bonus": 10.0}'::jsonb,
   '/weapons/lightning-heart.webp',
   'a0000001-0001-4000-8000-000000000003');

-- 마키아토 전용 무기
INSERT INTO weapons (id, name_ko, name_en, type, rarity, stats, image_url, character_id) VALUES
  ('b0000001-0001-4000-8000-000000000004',
   '부식의 화관',
   'Corrosive Wreath',
   '권총',
   'elite',
   '{"atk": 150, "heal_bonus": 18.0, "corrosion_bonus": 8.0}'::jsonb,
   '/weapons/corrosive-wreath.webp',
   'a0000001-0001-4000-8000-000000000004');

-- 범용 무기 (캐릭터 미지정)
INSERT INTO weapons (id, name_ko, name_en, type, rarity, stats, image_url, character_id) VALUES
  ('b0000001-0001-4000-8000-000000000005',
   '표준형 돌격소총',
   'Standard Assault Rifle',
   '돌격소총',
   'standard',
   '{"atk": 150, "crit_rate": 8.0}'::jsonb,
   '/weapons/standard-ar.webp',
   NULL),
  ('b0000001-0001-4000-8000-000000000006',
   '표준형 기관단총',
   'Standard SMG',
   '기관단총',
   'standard',
   '{"atk": 100, "def": 40}'::jsonb,
   '/weapons/standard-smg.webp',
   NULL),
  ('b0000001-0001-4000-8000-000000000007',
   '표준형 저격소총',
   'Standard Sniper Rifle',
   '저격소총',
   'standard',
   '{"atk": 200, "crit_dmg": 15.0}'::jsonb,
   '/weapons/standard-sniper.webp',
   NULL);


-- ============================================================================
-- 완료: 시드 데이터 입력 완료
-- ============================================================================
