'use client';

import { useState, useEffect } from 'react';
import { CompositionBuilder } from '@/components/builder/CompositionBuilder';
import { Skeleton } from '@/components/ui/Skeleton';
import { createClient } from '@/lib/supabase/client';
import type { Character, Weapon } from '@/lib/types/database';

// 더미 데이터 (DB 연결 전 UI 표시용)
const dummyCharacters: Character[] = [
  { id: '1', name_ko: '콜트', name_en: 'Colphne', name_cn: null, class: 'support', phase_type: 'burn', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '2', name_ko: '크로카', name_en: 'Krolik', name_cn: null, class: 'sentinel', phase_type: 'hydro', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '3', name_ko: '사쿠야', name_en: 'Sakuya', name_cn: null, class: 'vanguard', phase_type: 'electric', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '4', name_ko: '첸시', name_en: 'Cheeta', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '5', name_ko: '모신나강', name_en: 'Mosin-Nagant', name_cn: null, class: 'sentinel', phase_type: 'corrosion', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '6', name_ko: '톨로로', name_en: 'Tololo', name_cn: null, class: 'support', phase_type: 'electric', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '7', name_ko: '수오미', name_en: 'Suomi', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '8', name_ko: '페리트야', name_en: 'Peritya', name_cn: null, class: 'sentinel', phase_type: 'burn', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '9', name_ko: '마카로프', name_en: 'Makarov', name_cn: null, class: 'vanguard', phase_type: 'physical', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '10', name_ko: '비코르', name_en: 'Vepley', name_cn: null, class: 'sentinel', phase_type: 'hydro', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '11', name_ko: 'QBZ-191', name_en: 'QBZ-191', name_cn: null, class: 'sentinel', phase_type: 'electric', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '12', name_ko: '그로자', name_en: 'Groza', name_cn: null, class: 'vanguard', phase_type: 'burn', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '13', name_ko: '네게브', name_en: 'Negev', name_cn: null, class: 'sentinel', phase_type: 'physical', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '14', name_ko: '리터', name_en: 'Litter', name_cn: null, class: 'support', phase_type: 'corrosion', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '15', name_ko: '카리나', name_en: 'Karina', name_cn: null, class: 'bulwark', phase_type: 'hydro', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
];

const dummyWeapons: Weapon[] = [
  { id: 'w1', name_ko: '전술 소총 Mk.I', name_en: null, type: '소총', rarity: 'elite', stats: {}, image_url: null, character_id: null, created_at: '', updated_at: '' },
  { id: 'w2', name_ko: '정밀 권총 Mk.I', name_en: null, type: '권총', rarity: 'standard', stats: {}, image_url: null, character_id: null, created_at: '', updated_at: '' },
  { id: 'w3', name_ko: '중장갑 방패 Mk.I', name_en: null, type: '방패', rarity: 'elite', stats: {}, image_url: null, character_id: null, created_at: '', updated_at: '' },
  { id: 'w4', name_ko: '치유 지팡이 Mk.I', name_en: null, type: '지팡이', rarity: 'elite', stats: {}, image_url: null, character_id: null, created_at: '', updated_at: '' },
  { id: 'w5', name_ko: '산탄총 Mk.II', name_en: null, type: '산탄총', rarity: 'standard', stats: {}, image_url: null, character_id: null, created_at: '', updated_at: '' },
];

export default function NewCompositionPage() {
  const [characters, setCharacters] = useState<Character[]>(dummyCharacters);
  const [weapons, setWeapons] = useState<Weapon[]>(dummyWeapons);
  const [loading, setLoading] = useState(false);

  // 실제 구현 시 DB에서 캐릭터/무기 데이터 가져오기
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const supabase = createClient();

        const [charsResult, weaponsResult] = await Promise.all([
          supabase
            .from('characters')
            .select('*')
            .order('name_ko', { ascending: true }),
          supabase
            .from('weapons')
            .select('*')
            .order('name_ko', { ascending: true }),
        ]);

        if (charsResult.data && charsResult.data.length > 0) {
          setCharacters(charsResult.data);
        }
        if (weaponsResult.data && weaponsResult.data.length > 0) {
          setWeapons(weaponsResult.data);
        }
      } catch {
        // DB 연결 실패 시 더미 데이터 유지
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-6">
          <Skeleton className="h-[500px] w-80" />
          <div className="flex-1 space-y-4">
            <Skeleton className="h-48" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <CompositionBuilder characters={characters} weapons={weapons} />
    </div>
  );
}
