/**
 * 캐릭터 데이터 크롤링 스크립트
 * gf2.mcc.wiki에서 캐릭터 데이터를 크롤링하여 Supabase에 upsert
 *
 * 실행: npx ts-node src/scripts/crawl-characters.ts
 *
 * 필요 패키지:
 *   npm install cheerio node-fetch
 *   npm install -D @types/cheerio
 */

import { createClient } from '@supabase/supabase-js';

// ============================================================================
// 설정
// ============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const WIKI_BASE_URL = 'https://gf2.mcc.wiki';

// 클래스 매핑 (위키 표기 → DB ENUM)
const CLASS_MAP: Record<string, string> = {
  'Bulwark': 'bulwark',
  'Sentinel': 'sentinel',
  'Vanguard': 'vanguard',
  'Support': 'support',
  '방벽': 'bulwark',
  '보초': 'sentinel',
  '선봉': 'vanguard',
  '지원': 'support',
};

// 위상 속성 매핑
const PHASE_MAP: Record<string, string> = {
  'Electric': 'electric',
  'Hydro': 'hydro',
  'Corrosion': 'corrosion',
  'Freeze': 'freeze',
  'Burn': 'burn',
  'Physical': 'physical',
  '전도': 'electric',
  '탁류': 'hydro',
  '산성': 'corrosion',
  '빙결': 'freeze',
  '연소': 'burn',
  '물리': 'physical',
};

// 레어리티 매핑
const RARITY_MAP: Record<string, string> = {
  'SSR': 'elite',
  'SR': 'standard',
  'Elite': 'elite',
  'Standard': 'standard',
  '정예': 'elite',
  '표준': 'standard',
};

// ============================================================================
// Supabase 클라이언트 초기화
// ============================================================================

function getAdminClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    throw new Error(
      '환경 변수가 설정되지 않았습니다. NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY를 확인하세요.'
    );
  }

  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// ============================================================================
// 크롤링 함수
// ============================================================================

interface CharacterData {
  name_ko: string;
  name_en: string | null;
  name_cn: string | null;
  class: string;
  phase_type: string;
  rarity: string;
  stats: Record<string, number>;
  image_url: string | null;
  thumbnail_url: string | null;
}

interface SkillData {
  name: string;
  description: string | null;
  skill_type: string;
  icon_url: string | null;
}

interface WeaponData {
  name_ko: string;
  name_en: string | null;
  type: string;
  rarity: string;
  stats: Record<string, number>;
  image_url: string | null;
}

/**
 * 캐릭터 목록 페이지를 파싱하여 캐릭터 URL 목록 추출
 */
async function fetchCharacterList(): Promise<string[]> {
  // cheerio를 동적으로 임포트
  const cheerio = await import('cheerio');

  const response = await fetch(`${WIKI_BASE_URL}/wiki/T-Doll`);
  if (!response.ok) {
    throw new Error(`캐릭터 목록 페이지 로드 실패: ${response.status}`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  const characterUrls: string[] = [];

  // 캐릭터 카드/링크 추출 (위키 구조에 따라 셀렉터 조정 필요)
  $('a[href*="/wiki/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href && href.startsWith('/wiki/') && !href.includes(':') && !href.includes('Main_Page')) {
      const fullUrl = `${WIKI_BASE_URL}${href}`;
      if (!characterUrls.includes(fullUrl)) {
        characterUrls.push(fullUrl);
      }
    }
  });

  console.log(`발견된 캐릭터 페이지 수: ${characterUrls.length}`);
  return characterUrls;
}

/**
 * 개별 캐릭터 상세 페이지 파싱
 */
async function fetchCharacterDetail(url: string): Promise<{
  character: CharacterData;
  skills: SkillData[];
  weapons: WeaponData[];
} | null> {
  const cheerio = await import('cheerio');

  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.warn(`캐릭터 페이지 로드 실패: ${url} (${response.status})`);
      return null;
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // 캐릭터 이름 추출
    const nameKo = $('h1.page-header__title, .mw-page-title-main').first().text().trim();
    if (!nameKo) {
      console.warn(`캐릭터 이름을 추출할 수 없습니다: ${url}`);
      return null;
    }

    // 인포박스에서 정보 추출 (위키마다 구조가 다를 수 있음)
    const infobox = $('.portable-infobox, .infobox, .character-info').first();

    // 클래스 추출
    let characterClass = 'sentinel'; // 기본값
    const classText = infobox.find('[data-source="class"], .class').text().trim();
    for (const [key, value] of Object.entries(CLASS_MAP)) {
      if (classText.includes(key)) {
        characterClass = value;
        break;
      }
    }

    // 위상 속성 추출
    let phaseType = 'physical'; // 기본값
    const phaseText = infobox.find('[data-source="element"], [data-source="phase"], .element').text().trim();
    for (const [key, value] of Object.entries(PHASE_MAP)) {
      if (phaseText.includes(key)) {
        phaseType = value;
        break;
      }
    }

    // 레어리티 추출
    let rarity = 'elite'; // 기본값
    const rarityText = infobox.find('[data-source="rarity"], .rarity').text().trim();
    for (const [key, value] of Object.entries(RARITY_MAP)) {
      if (rarityText.includes(key)) {
        rarity = value;
        break;
      }
    }

    // 스탯 추출
    const stats: Record<string, number> = {};
    const statLabels = ['HP', 'ATK', 'DEF', 'Crit Rate', 'Crit DMG'];
    for (const label of statLabels) {
      const statEl = $(`.stat-${label.toLowerCase().replace(/\s+/g, '-')}, [data-source="${label.toLowerCase()}"]`);
      const statValue = parseFloat(statEl.text().replace(/[^0-9.]/g, ''));
      if (!isNaN(statValue)) {
        stats[label.toLowerCase().replace(/\s+/g, '_')] = statValue;
      }
    }

    // 이미지 추출
    const imageUrl = infobox.find('img').first().attr('src') || null;
    const thumbnailUrl = imageUrl; // 동일하게 사용 (추후 별도 처리 가능)

    // 스킬 추출
    const skills: SkillData[] = [];
    const skillTypes = ['active', 'passive', 'ultimate', 'neural'];
    $('.skill-section, .ability-section').each((i, el) => {
      const name = $(el).find('.skill-name, h3').first().text().trim();
      const description = $(el).find('.skill-description, p').first().text().trim();

      if (name) {
        skills.push({
          name,
          description: description || null,
          skill_type: skillTypes[i] || 'active',
          icon_url: $(el).find('img').first().attr('src') || null,
        });
      }
    });

    // 무기 추출
    const weapons: WeaponData[] = [];
    $('.weapon-section, .weapon-info').each((_, el) => {
      const weaponName = $(el).find('.weapon-name, h4').first().text().trim();
      if (weaponName) {
        weapons.push({
          name_ko: weaponName,
          name_en: null,
          type: $(el).find('.weapon-type').text().trim() || '소총',
          rarity: 'elite',
          stats: {},
          image_url: $(el).find('img').first().attr('src') || null,
        });
      }
    });

    const character: CharacterData = {
      name_ko: nameKo,
      name_en: null, // 영문 이름은 별도 소스 필요
      name_cn: null,
      class: characterClass,
      phase_type: phaseType,
      rarity,
      stats,
      image_url: imageUrl ? (imageUrl.startsWith('http') ? imageUrl : `${WIKI_BASE_URL}${imageUrl}`) : null,
      thumbnail_url: thumbnailUrl ? (thumbnailUrl.startsWith('http') ? thumbnailUrl : `${WIKI_BASE_URL}${thumbnailUrl}`) : null,
    };

    return { character, skills, weapons };
  } catch (err) {
    console.error(`캐릭터 상세 파싱 오류 (${url}):`, err);
    return null;
  }
}

// ============================================================================
// 메인 크롤링 로직
// ============================================================================

async function main() {
  console.log('===== GF2 캐릭터 데이터 크롤링 시작 =====');
  console.log(`위키 URL: ${WIKI_BASE_URL}`);

  const adminClient = getAdminClient();

  // 동기화 로그 시작
  const { data: syncLog } = await adminClient
    .from('data_sync_logs')
    .insert({
      source: 'gf2.mcc.wiki',
      status: 'running',
    })
    .select('id')
    .single();

  const syncLogId = syncLog?.id;
  let recordsUpdated = 0;

  try {
    // 1. 캐릭터 목록 가져오기
    const characterUrls = await fetchCharacterList();
    console.log(`\n크롤링할 캐릭터 수: ${characterUrls.length}`);

    // 2. 각 캐릭터 상세 페이지 크롤링
    for (const url of characterUrls) {
      // 속도 제한 (위키 서버 부하 방지)
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const result = await fetchCharacterDetail(url);
      if (!result) continue;

      const { character, skills, weapons } = result;
      console.log(`\n처리 중: ${character.name_ko}`);

      // 3. 캐릭터 upsert (name_ko 기준)
      const { data: existingChar } = await adminClient
        .from('characters')
        .select('id')
        .eq('name_ko', character.name_ko)
        .single();

      let characterId: string;

      if (existingChar) {
        // 업데이트
        const { data: updatedChar } = await adminClient
          .from('characters')
          .update({
            name_en: character.name_en,
            name_cn: character.name_cn,
            class: character.class,
            phase_type: character.phase_type,
            rarity: character.rarity,
            stats: character.stats,
            image_url: character.image_url,
            thumbnail_url: character.thumbnail_url,
          })
          .eq('id', existingChar.id)
          .select('id')
          .single();

        characterId = updatedChar!.id;
        console.log(`  업데이트 완료: ${character.name_ko}`);
      } else {
        // 신규 등록
        const { data: newChar } = await adminClient
          .from('characters')
          .insert(character)
          .select('id')
          .single();

        characterId = newChar!.id;
        console.log(`  신규 등록: ${character.name_ko}`);
      }

      // 4. 스킬 upsert
      if (skills.length > 0) {
        // 기존 스킬 삭제 후 재등록
        await adminClient
          .from('character_skills')
          .delete()
          .eq('character_id', characterId);

        const skillInserts = skills.map((s) => ({
          character_id: characterId,
          name: s.name,
          description: s.description,
          skill_type: s.skill_type,
          icon_url: s.icon_url,
        }));

        await adminClient.from('character_skills').insert(skillInserts);
        console.log(`  스킬 ${skills.length}개 등록`);
      }

      // 5. 무기 upsert
      for (const weapon of weapons) {
        const { data: existingWeapon } = await adminClient
          .from('weapons')
          .select('id')
          .eq('name_ko', weapon.name_ko)
          .single();

        if (existingWeapon) {
          await adminClient
            .from('weapons')
            .update({
              type: weapon.type,
              rarity: weapon.rarity,
              stats: weapon.stats,
              image_url: weapon.image_url,
              character_id: characterId,
            })
            .eq('id', existingWeapon.id);
        } else {
          await adminClient.from('weapons').insert({
            ...weapon,
            character_id: characterId,
          });
        }
      }

      if (weapons.length > 0) {
        console.log(`  무기 ${weapons.length}개 등록`);
      }

      recordsUpdated++;
    }

    // 동기화 로그 성공
    if (syncLogId) {
      await adminClient
        .from('data_sync_logs')
        .update({
          status: 'success',
          records_updated: recordsUpdated,
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLogId);
    }

    console.log(`\n===== 크롤링 완료: ${recordsUpdated}개 캐릭터 처리 =====`);
  } catch (err) {
    console.error('크롤링 오류:', err);

    // 동기화 로그 실패
    if (syncLogId) {
      await adminClient
        .from('data_sync_logs')
        .update({
          status: 'failed',
          records_updated: recordsUpdated,
          error_message: err instanceof Error ? err.message : String(err),
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLogId);
    }

    process.exit(1);
  }
}

// 스크립트 직접 실행
main().catch(console.error);
