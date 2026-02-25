/**
 * GitHub Dimbreath/GFL2Data 연동 스크립트
 * GitHub API로 최신 게임 데이터 파일을 가져와 DB에 동기화
 *
 * 실행: npx ts-node src/scripts/sync-game-data.ts
 */

import { createClient } from '@supabase/supabase-js';

// ============================================================================
// 설정
// ============================================================================

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || ''; // 선택사항 (rate limit 완화용)

const GITHUB_REPO = 'Dimbreath/GFL2Data';
const GITHUB_API_BASE = `https://api.github.com/repos/${GITHUB_REPO}`;

// 데이터 파일 경로 (실제 리포지토리 구조에 따라 조정 필요)
const DATA_PATHS = {
  characters: 'TextMap/Character',
  weapons: 'TextMap/Weapon',
  skills: 'TextMap/Skill',
};

// ============================================================================
// 타입 정의
// ============================================================================

interface GitHubFileEntry {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string;
  type: 'file' | 'dir';
}

interface GameCharacterData {
  id: number;
  name: string;
  name_cn?: string;
  name_en?: string;
  name_ko?: string;
  class_type?: number;
  element_type?: number;
  rarity?: number;
  hp?: number;
  atk?: number;
  def?: number;
  crit_rate?: number;
  crit_dmg?: number;
  [key: string]: unknown;
}

interface GameWeaponData {
  id: number;
  name: string;
  name_cn?: string;
  name_en?: string;
  name_ko?: string;
  weapon_type?: number;
  rarity?: number;
  character_id?: number;
  [key: string]: unknown;
}

// ============================================================================
// 클래스/속성 매핑 (게임 내부 ID → DB ENUM)
// ============================================================================

const CLASS_TYPE_MAP: Record<number, string> = {
  1: 'bulwark',
  2: 'sentinel',
  3: 'vanguard',
  4: 'support',
};

const ELEMENT_TYPE_MAP: Record<number, string> = {
  1: 'electric',
  2: 'hydro',
  3: 'corrosion',
  4: 'freeze',
  5: 'burn',
  6: 'physical',
};

const RARITY_TYPE_MAP: Record<number, string> = {
  5: 'elite',   // SSR
  4: 'standard', // SR
};

// ============================================================================
// GitHub API 헬퍼
// ============================================================================

function getGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'GF2Comps-DataSync',
  };

  if (GITHUB_TOKEN) {
    headers['Authorization'] = `Bearer ${GITHUB_TOKEN}`;
  }

  return headers;
}

/**
 * GitHub API에서 디렉토리 내 파일 목록 조회
 */
async function listFiles(path: string): Promise<GitHubFileEntry[]> {
  const response = await fetch(`${GITHUB_API_BASE}/contents/${path}`, {
    headers: getGitHubHeaders(),
  });

  if (!response.ok) {
    throw new Error(`GitHub API 오류 (${path}): ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [data];
}

/**
 * GitHub에서 파일 내용 다운로드 (JSON)
 */
async function downloadJson<T>(downloadUrl: string): Promise<T> {
  const response = await fetch(downloadUrl, {
    headers: getGitHubHeaders(),
  });

  if (!response.ok) {
    throw new Error(`파일 다운로드 실패: ${downloadUrl} (${response.status})`);
  }

  return response.json() as Promise<T>;
}

// ============================================================================
// Supabase 클라이언트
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
// 캐릭터 동기화
// ============================================================================

async function syncCharacters(adminClient: ReturnType<typeof getAdminClient>): Promise<number> {
  console.log('\n--- 캐릭터 데이터 동기화 시작 ---');

  let updated = 0;

  try {
    const files = await listFiles(DATA_PATHS.characters);
    const jsonFiles = files.filter((f) => f.name.endsWith('.json'));
    console.log(`캐릭터 데이터 파일 수: ${jsonFiles.length}`);

    for (const file of jsonFiles) {
      // 속도 제한 (GitHub API rate limit 준수)
      await new Promise((resolve) => setTimeout(resolve, 500));

      try {
        const data = await downloadJson<GameCharacterData | GameCharacterData[]>(file.download_url);
        const characters = Array.isArray(data) ? data : [data];

        for (const char of characters) {
          if (!char.name && !char.name_ko && !char.name_en) continue;

          const name_ko = char.name_ko || char.name || char.name_en || 'Unknown';
          const characterClass = CLASS_TYPE_MAP[char.class_type || 0] || 'sentinel';
          const phaseType = ELEMENT_TYPE_MAP[char.element_type || 0] || 'physical';
          const rarity = RARITY_TYPE_MAP[char.rarity || 5] || 'elite';

          const stats: Record<string, number> = {};
          if (char.hp) stats.hp = char.hp;
          if (char.atk) stats.atk = char.atk;
          if (char.def) stats.def = char.def;
          if (char.crit_rate) stats.crit_rate = char.crit_rate;
          if (char.crit_dmg) stats.crit_dmg = char.crit_dmg;

          // 기존 캐릭터 확인 (이름 기반)
          const { data: existing } = await adminClient
            .from('characters')
            .select('id')
            .eq('name_ko', name_ko)
            .single();

          if (existing) {
            await adminClient
              .from('characters')
              .update({
                name_en: char.name_en || null,
                name_cn: char.name_cn || null,
                class: characterClass,
                phase_type: phaseType,
                rarity,
                stats,
              })
              .eq('id', existing.id);
            console.log(`  업데이트: ${name_ko}`);
          } else {
            await adminClient.from('characters').insert({
              name_ko,
              name_en: char.name_en || null,
              name_cn: char.name_cn || null,
              class: characterClass,
              phase_type: phaseType,
              rarity,
              stats,
            });
            console.log(`  신규 등록: ${name_ko}`);
          }

          updated++;
        }
      } catch (fileErr) {
        console.error(`  파일 처리 오류 (${file.name}):`, fileErr);
      }
    }
  } catch (err) {
    console.error('캐릭터 동기화 오류:', err);
  }

  console.log(`캐릭터 동기화 완료: ${updated}개 처리`);
  return updated;
}

// ============================================================================
// 무기 동기화
// ============================================================================

async function syncWeapons(adminClient: ReturnType<typeof getAdminClient>): Promise<number> {
  console.log('\n--- 무기 데이터 동기화 시작 ---');

  let updated = 0;

  try {
    const files = await listFiles(DATA_PATHS.weapons);
    const jsonFiles = files.filter((f) => f.name.endsWith('.json'));
    console.log(`무기 데이터 파일 수: ${jsonFiles.length}`);

    for (const file of jsonFiles) {
      await new Promise((resolve) => setTimeout(resolve, 500));

      try {
        const data = await downloadJson<GameWeaponData | GameWeaponData[]>(file.download_url);
        const weapons = Array.isArray(data) ? data : [data];

        for (const weapon of weapons) {
          if (!weapon.name && !weapon.name_ko && !weapon.name_en) continue;

          const name_ko = weapon.name_ko || weapon.name || weapon.name_en || 'Unknown';
          const rarity = RARITY_TYPE_MAP[weapon.rarity || 5] || 'elite';

          // 무기 타입 매핑 (실제 데이터 구조에 따라 조정)
          const weaponTypeMap: Record<number, string> = {
            1: '소총',
            2: '권총',
            3: '산탄총',
            4: '기관단총',
            5: '저격소총',
            6: '도검',
          };
          const weaponType = weaponTypeMap[weapon.weapon_type || 0] || '소총';

          const { data: existing } = await adminClient
            .from('weapons')
            .select('id')
            .eq('name_ko', name_ko)
            .single();

          if (existing) {
            await adminClient
              .from('weapons')
              .update({
                name_en: weapon.name_en || null,
                type: weaponType,
                rarity,
              })
              .eq('id', existing.id);
          } else {
            await adminClient.from('weapons').insert({
              name_ko,
              name_en: weapon.name_en || null,
              type: weaponType,
              rarity,
            });
          }

          updated++;
        }
      } catch (fileErr) {
        console.error(`  파일 처리 오류 (${file.name}):`, fileErr);
      }
    }
  } catch (err) {
    console.error('무기 동기화 오류:', err);
  }

  console.log(`무기 동기화 완료: ${updated}개 처리`);
  return updated;
}

// ============================================================================
// 메인 실행
// ============================================================================

async function main() {
  console.log('===== GF2 게임 데이터 동기화 시작 =====');
  console.log(`GitHub 리포: ${GITHUB_REPO}`);
  console.log(`시작 시간: ${new Date().toISOString()}`);

  const adminClient = getAdminClient();

  // 동기화 로그 생성
  const { data: syncLog } = await adminClient
    .from('data_sync_logs')
    .insert({
      source: `github:${GITHUB_REPO}`,
      status: 'running',
    })
    .select('id')
    .single();

  const syncLogId = syncLog?.id;
  let totalUpdated = 0;

  try {
    // 캐릭터 동기화
    const charCount = await syncCharacters(adminClient);
    totalUpdated += charCount;

    // 무기 동기화
    const weaponCount = await syncWeapons(adminClient);
    totalUpdated += weaponCount;

    // 동기화 로그 성공
    if (syncLogId) {
      await adminClient
        .from('data_sync_logs')
        .update({
          status: 'success',
          records_updated: totalUpdated,
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLogId);
    }

    console.log(`\n===== 동기화 완료: 총 ${totalUpdated}개 레코드 처리 =====`);
  } catch (err) {
    console.error('동기화 오류:', err);

    if (syncLogId) {
      await adminClient
        .from('data_sync_logs')
        .update({
          status: 'failed',
          records_updated: totalUpdated,
          error_message: err instanceof Error ? err.message : String(err),
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLogId);
    }

    process.exit(1);
  }
}

main().catch(console.error);
