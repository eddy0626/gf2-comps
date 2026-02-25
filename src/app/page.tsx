import Link from 'next/link';
import { ArrowRight, TrendingUp, Clock, Trophy, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ContentTagBadge, TierBadge } from '@/components/ui/Badge';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { ClassIcon } from '@/components/character/ClassIcon';
import { cn, formatNumber, formatRelativeTime } from '@/lib/utils';
import type { CompositionWithDetails, Character, TierGrade } from '@/lib/types/database';
import { CLASS_LABELS } from '@/lib/types/database';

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
];

const dummyCompositions: CompositionWithDetails[] = [
  {
    id: 'comp-1', title: '연소 올인 딜 조합', description: null,
    author_user_id: null, author_nickname: '지휘관A', author_password_hash: null,
    view_count: 1230, upvote_count: 89, downvote_count: 3, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['story', 'supply'],
    slots: [
      { id: 's1', composition_id: 'comp-1', slot_order: 1, character_id: '4', weapon_id: null, role_note: null, character: dummyCharacters[3], weapon: null },
      { id: 's2', composition_id: 'comp-1', slot_order: 2, character_id: '1', weapon_id: null, role_note: null, character: dummyCharacters[0], weapon: null },
      { id: 's3', composition_id: 'comp-1', slot_order: 3, character_id: '8', weapon_id: null, role_note: null, character: dummyCharacters[7], weapon: null },
      { id: 's4', composition_id: 'comp-1', slot_order: 4, character_id: '3', weapon_id: null, role_note: null, character: dummyCharacters[2], weapon: null },
      { id: 's5', composition_id: 'comp-1', slot_order: 5, character_id: '6', weapon_id: null, role_note: null, character: dummyCharacters[5], weapon: null },
    ],
    author_profile: null, comment_count: 12,
  },
  {
    id: 'comp-2', title: 'PvP 빙결 CC 조합', description: null,
    author_user_id: null, author_nickname: '전술가B', author_password_hash: null,
    view_count: 856, upvote_count: 67, downvote_count: 5, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['pvp'],
    slots: [
      { id: 's6', composition_id: 'comp-2', slot_order: 1, character_id: '7', weapon_id: null, role_note: null, character: dummyCharacters[6], weapon: null },
      { id: 's7', composition_id: 'comp-2', slot_order: 2, character_id: '2', weapon_id: null, role_note: null, character: dummyCharacters[1], weapon: null },
      { id: 's8', composition_id: 'comp-2', slot_order: 3, character_id: '10', weapon_id: null, role_note: null, character: dummyCharacters[9], weapon: null },
      { id: 's9', composition_id: 'comp-2', slot_order: 4, character_id: '3', weapon_id: null, role_note: null, character: dummyCharacters[2], weapon: null },
      { id: 's10', composition_id: 'comp-2', slot_order: 5, character_id: '6', weapon_id: null, role_note: null, character: dummyCharacters[5], weapon: null },
    ],
    author_profile: null, comment_count: 8,
  },
  {
    id: 'comp-3', title: '길드레이드 산성 특화', description: null,
    author_user_id: null, author_nickname: '레이더C', author_password_hash: null,
    view_count: 645, upvote_count: 52, downvote_count: 2, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['guild_raid'],
    slots: [
      { id: 's11', composition_id: 'comp-3', slot_order: 1, character_id: '4', weapon_id: null, role_note: null, character: dummyCharacters[3], weapon: null },
      { id: 's12', composition_id: 'comp-3', slot_order: 2, character_id: '5', weapon_id: null, role_note: null, character: dummyCharacters[4], weapon: null },
      { id: 's13', composition_id: 'comp-3', slot_order: 3, character_id: '9', weapon_id: null, role_note: null, character: dummyCharacters[8], weapon: null },
      { id: 's14', composition_id: 'comp-3', slot_order: 4, character_id: '1', weapon_id: null, role_note: null, character: dummyCharacters[0], weapon: null },
      { id: 's15', composition_id: 'comp-3', slot_order: 5, character_id: '6', weapon_id: null, role_note: null, character: dummyCharacters[5], weapon: null },
    ],
    author_profile: null, comment_count: 5,
  },
  {
    id: 'comp-4', title: '뉴비 친화 스토리 클리어', description: null,
    author_user_id: null, author_nickname: '멘토D', author_password_hash: null,
    view_count: 2150, upvote_count: 124, downvote_count: 1, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['story'],
    slots: [
      { id: 's16', composition_id: 'comp-4', slot_order: 1, character_id: '7', weapon_id: null, role_note: null, character: dummyCharacters[6], weapon: null },
      { id: 's17', composition_id: 'comp-4', slot_order: 2, character_id: '8', weapon_id: null, role_note: null, character: dummyCharacters[7], weapon: null },
      { id: 's18', composition_id: 'comp-4', slot_order: 3, character_id: '5', weapon_id: null, role_note: null, character: dummyCharacters[4], weapon: null },
      { id: 's19', composition_id: 'comp-4', slot_order: 4, character_id: '9', weapon_id: null, role_note: null, character: dummyCharacters[8], weapon: null },
      { id: 's20', composition_id: 'comp-4', slot_order: 5, character_id: '1', weapon_id: null, role_note: null, character: dummyCharacters[0], weapon: null },
    ],
    author_profile: null, comment_count: 23,
  },
  {
    id: 'comp-5', title: '전도 체인 극딜 조합', description: null,
    author_user_id: null, author_nickname: '전략가E', author_password_hash: null,
    view_count: 780, upvote_count: 45, downvote_count: 4, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['simulation', 'event'],
    slots: [
      { id: 's21', composition_id: 'comp-5', slot_order: 1, character_id: '4', weapon_id: null, role_note: null, character: dummyCharacters[3], weapon: null },
      { id: 's22', composition_id: 'comp-5', slot_order: 2, character_id: '3', weapon_id: null, role_note: null, character: dummyCharacters[2], weapon: null },
      { id: 's23', composition_id: 'comp-5', slot_order: 3, character_id: '6', weapon_id: null, role_note: null, character: dummyCharacters[5], weapon: null },
      { id: 's24', composition_id: 'comp-5', slot_order: 4, character_id: '2', weapon_id: null, role_note: null, character: dummyCharacters[1], weapon: null },
      { id: 's25', composition_id: 'comp-5', slot_order: 5, character_id: '1', weapon_id: null, role_note: null, character: dummyCharacters[0], weapon: null },
    ],
    author_profile: null, comment_count: 7,
  },
  {
    id: 'comp-6', title: '탁류 보급작전 속공 조합', description: null,
    author_user_id: null, author_nickname: '효율F', author_password_hash: null,
    view_count: 430, upvote_count: 31, downvote_count: 2, patch_version: '1.0.0',
    is_hidden: false, created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), updated_at: '',
    tags: ['supply'],
    slots: [
      { id: 's26', composition_id: 'comp-6', slot_order: 1, character_id: '7', weapon_id: null, role_note: null, character: dummyCharacters[6], weapon: null },
      { id: 's27', composition_id: 'comp-6', slot_order: 2, character_id: '2', weapon_id: null, role_note: null, character: dummyCharacters[1], weapon: null },
      { id: 's28', composition_id: 'comp-6', slot_order: 3, character_id: '10', weapon_id: null, role_note: null, character: dummyCharacters[9], weapon: null },
      { id: 's29', composition_id: 'comp-6', slot_order: 4, character_id: '9', weapon_id: null, role_note: null, character: dummyCharacters[8], weapon: null },
      { id: 's30', composition_id: 'comp-6', slot_order: 5, character_id: '6', weapon_id: null, role_note: null, character: dummyCharacters[5], weapon: null },
    ],
    author_profile: null, comment_count: 3,
  },
];

const dummyTierData: { character: Character; tier: TierGrade }[] = [
  { character: dummyCharacters[0], tier: 'S' },
  { character: dummyCharacters[2], tier: 'S' },
  { character: dummyCharacters[5], tier: 'S' },
  { character: dummyCharacters[1], tier: 'A' },
  { character: dummyCharacters[6], tier: 'A' },
  { character: dummyCharacters[7], tier: 'A' },
  { character: dummyCharacters[9], tier: 'A' },
];

export default async function HomePage() {
  // 실제 연결 시 서버에서 데이터 가져오기
  // const supabase = createClient();
  // const { data: compositions } = await supabase...

  const popularComps = [...dummyCompositions].sort((a, b) => b.upvote_count - a.upvote_count).slice(0, 6);
  const latestComps = [...dummyCompositions].sort((a, b) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  ).slice(0, 6);

  return (
    <div className="space-y-16 pb-16">
      {/* 히어로 섹션 */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 via-transparent to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16">
          <div className="text-center space-y-6 max-w-3xl mx-auto">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
              <span className="text-zinc-100">소녀전선2</span>
              <br />
              <span className="gradient-text">최고의 팀 조합</span>
              <span className="text-zinc-100">을 찾아보세요</span>
            </h1>
            <p className="text-lg text-zinc-400 max-w-xl mx-auto">
              커뮤니티가 추천하는 최적의 캐릭터 편성을 확인하고,
              나만의 조합을 공유해보세요.
            </p>
            <div className="flex items-center justify-center gap-4 pt-4">
              <Link href="/compositions">
                <Button size="lg">
                  조합 둘러보기
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
              <Link href="/compositions/new">
                <Button variant="secondary" size="lg">
                  <Plus className="w-5 h-5" />
                  조합 등록하기
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 인기 조합 TOP 6 */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-zinc-100">
            <TrendingUp className="w-6 h-6 text-amber-500" />
            인기 조합
          </h2>
          <Link
            href="/compositions?sort=popular"
            className="text-sm text-zinc-400 hover:text-amber-500 transition-colors flex items-center gap-1"
          >
            더보기 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {popularComps.map((comp) => (
            <CompCard key={comp.id} comp={comp} />
          ))}
        </div>
      </section>

      {/* 최신 조합 */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-zinc-100">
            <Clock className="w-6 h-6 text-amber-500" />
            최신 조합
          </h2>
          <Link
            href="/compositions?sort=latest"
            className="text-sm text-zinc-400 hover:text-amber-500 transition-colors flex items-center gap-1"
          >
            더보기 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {latestComps.map((comp) => (
            <CompCard key={comp.id} comp={comp} />
          ))}
        </div>
      </section>

      {/* 티어리스트 미리보기 */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-zinc-100">
            <Trophy className="w-6 h-6 text-amber-500" />
            티어리스트 미리보기
          </h2>
          <Link
            href="/tierlist"
            className="text-sm text-zinc-400 hover:text-amber-500 transition-colors flex items-center gap-1"
          >
            전체 보기 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <Card className="p-6">
          <div className="space-y-6">
            {/* S 티어 */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <TierBadge tier="S" />
                <span className="text-sm font-medium text-zinc-400">최상위 티어</span>
              </div>
              <div className="flex flex-wrap gap-4">
                {dummyTierData
                  .filter((d) => d.tier === 'S')
                  .map((d) => (
                    <div key={d.character.id} className="flex flex-col items-center gap-1.5">
                      <CharacterIcon character={d.character} size="lg" />
                      <span className="text-xs text-zinc-300 font-medium">
                        {d.character.name_ko}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* A 티어 */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <TierBadge tier="A" />
                <span className="text-sm font-medium text-zinc-400">상위 티어</span>
              </div>
              <div className="flex flex-wrap gap-4">
                {dummyTierData
                  .filter((d) => d.tier === 'A')
                  .map((d) => (
                    <div key={d.character.id} className="flex flex-col items-center gap-1.5">
                      <CharacterIcon character={d.character} size="lg" />
                      <span className="text-xs text-zinc-300 font-medium">
                        {d.character.name_ko}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* CTA 섹션 */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card className="p-8 sm:p-12 text-center bg-gradient-to-b from-zinc-900 to-zinc-900/50 border-amber-500/20">
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-100 mb-4">
            나만의 조합을 공유해보세요
          </h2>
          <p className="text-zinc-400 mb-8 max-w-lg mx-auto">
            드래그 & 드롭으로 쉽게 팀 편성을 만들고,
            커뮤니티와 함께 최적의 조합을 찾아가세요.
            회원가입 없이도 참여할 수 있습니다.
          </p>
          <Link href="/compositions/new">
            <Button size="lg">
              <Plus className="w-5 h-5" />
              조합 등록하기
            </Button>
          </Link>
        </Card>
      </section>
    </div>
  );
}

/** 홈페이지용 간소화된 조합 카드 */
function CompCard({ comp }: { comp: CompositionWithDetails }) {
  const authorName = comp.author_profile?.nickname || comp.author_nickname || '익명';

  return (
    <Link href={`/compositions/${comp.id}`}>
      <Card hoverable className="h-full">
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2 flex-1">
              {comp.title}
            </h3>
            <div className="flex flex-wrap gap-1 shrink-0">
              {comp.tags.slice(0, 2).map((tag) => (
                <ContentTagBadge key={tag} tag={tag} />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3 py-2">
            {comp.slots
              .sort((a, b) => a.slot_order - b.slot_order)
              .map((slot) => (
                <div key={slot.id} className="flex flex-col items-center gap-1">
                  <CharacterIcon character={slot.character} size="md" showBadges={false} />
                </div>
              ))}
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {comp.slots
              .sort((a, b) => a.slot_order - b.slot_order)
              .map((slot) => (
                <div key={slot.id} className="flex flex-col items-center">
                  <ClassIcon charClass={slot.character.class} size="xs" />
                  <span className="text-[10px] text-zinc-500 mt-0.5">
                    {CLASS_LABELS[slot.character.class]}
                  </span>
                </div>
              ))}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                {formatNumber(comp.upvote_count)}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 text-center">👁</span>
                {formatNumber(comp.view_count)}
              </span>
            </div>
            <span className="text-xs text-zinc-500">
              {authorName} · {formatRelativeTime(comp.created_at)}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
