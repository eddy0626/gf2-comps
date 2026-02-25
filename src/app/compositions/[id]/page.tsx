import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Eye, Clock, Shield, Sword, Swords, Heart, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ContentTagBadge, ClassBadge, PhaseBadge, RarityBadge } from '@/components/ui/Badge';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { ClassIcon } from '@/components/character/ClassIcon';
import { PhaseIcon } from '@/components/character/PhaseIcon';
import { VoteButtons } from '@/components/composition/VoteButtons';
import { CommentSection } from '@/components/composition/CommentSection';
import { cn, formatRelativeTime, formatNumber, formatDate } from '@/lib/utils';
import type {
  CompositionDetail,
  ContentTag,
  Character,
} from '@/lib/types/database';
import { CLASS_LABELS, PHASE_LABELS, RARITY_LABELS } from '@/lib/types/database';

// 더미 데이터
const dummyCharacters: Character[] = [
  { id: '1', name_ko: '콜트', name_en: 'Colphne', name_cn: null, class: 'support', phase_type: 'burn', rarity: 'elite', stats: { hp: 12500, atk: 480, def: 350, crit_rate: 5.0, crit_dmg: 120.0 }, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '2', name_ko: '크로카', name_en: 'Krolik', name_cn: null, class: 'sentinel', phase_type: 'hydro', rarity: 'elite', stats: { hp: 9800, atk: 720, def: 280, crit_rate: 15.0, crit_dmg: 150.0 }, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '3', name_ko: '사쿠야', name_en: 'Sakuya', name_cn: null, class: 'vanguard', phase_type: 'electric', rarity: 'elite', stats: { hp: 10200, atk: 650, def: 420, crit_rate: 12.0, crit_dmg: 140.0 }, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '4', name_ko: '첸시', name_en: 'Cheeta', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: { hp: 15800, atk: 320, def: 850, crit_rate: 3.0, crit_dmg: 100.0 }, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '5', name_ko: '톨로로', name_en: 'Tololo', name_cn: null, class: 'support', phase_type: 'electric', rarity: 'elite', stats: { hp: 11200, atk: 520, def: 380, crit_rate: 8.0, crit_dmg: 130.0 }, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
];

const dummyAltCharacters: Character[] = [
  { id: '6', name_ko: '수오미', name_en: 'Suomi', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '7', name_ko: '마카로프', name_en: 'Makarov', name_cn: null, class: 'vanguard', phase_type: 'physical', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
];

const dummyComposition: CompositionDetail = {
  id: 'comp-1',
  title: '연소 올인 딜 조합 - 보급작전 S랭크 가이드',
  description: `## 조합 개요

이 조합은 **연소 속성** 캐릭터를 중심으로 한 극딜 조합입니다.
보급작전과 스토리 전역에서 높은 성능을 발휘합니다.

## 전투 순서

1. **첸시**가 전방에서 적의 공격을 흡수합니다
2. **콜트**가 팀 전체 버프를 걸어줍니다
3. **크로카**와 **사쿠야**가 메인 딜링을 담당합니다
4. **톨로로**가 추가 지원과 디버프를 제공합니다

## 운용 팁

- 콜트의 궁극기를 먼저 사용하여 공격력 버프 후 딜링에 들어가세요
- 첸시의 실드가 유지되는 동안 최대한 딜을 집중하세요
- 보스전에서는 사쿠야의 체인 스킬을 적극 활용하세요`,
  author_user_id: null,
  author_nickname: '지휘관A',
  author_password_hash: null,
  view_count: 1230,
  upvote_count: 89,
  downvote_count: 3,
  patch_version: '1.0.0',
  is_hidden: false,
  created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  updated_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
  tags: ['story', 'supply'],
  slots: [
    { id: 's1', composition_id: 'comp-1', slot_order: 1, character_id: '4', weapon_id: null, role_note: '전방 탱킹 담당. 실드 스킬 우선 사용하여 팀 보호.', character: dummyCharacters[3], weapon: null },
    { id: 's2', composition_id: 'comp-1', slot_order: 2, character_id: '1', weapon_id: null, role_note: '팀 버프 담당. 궁극기로 공격력 증가 후 딜링 타이밍에 맞춰 사용.', character: dummyCharacters[0], weapon: null },
    { id: 's3', composition_id: 'comp-1', slot_order: 3, character_id: '2', weapon_id: null, role_note: '메인 딜러. 크리티컬 위주 세팅. 보스에게 집중 딜링.', character: dummyCharacters[1], weapon: null },
    { id: 's4', composition_id: 'comp-1', slot_order: 4, character_id: '3', weapon_id: null, role_note: '서브 딜러 겸 척후. 체인 스킬로 보스 쇠약 부여.', character: dummyCharacters[2], weapon: null },
    { id: 's5', composition_id: 'comp-1', slot_order: 5, character_id: '5', weapon_id: null, role_note: '보조 지원. 디버프 및 추가 힐링 담당.', character: dummyCharacters[4], weapon: null },
  ],
  author_profile: null,
  comment_count: 12,
  alternatives: [
    { id: 'alt1', composition_id: 'comp-1', slot_order: 1, character_id: '6', note: '첸시 대신 수오미 사용 가능. 생존력은 높지만 딜 시너지가 약간 줄어듭니다.', character: dummyAltCharacters[0] },
    { id: 'alt2', composition_id: 'comp-1', slot_order: 4, character_id: '7', note: '사쿠야가 없으면 마카로프로 대체. SR이라 육성 부담이 적습니다.', character: dummyAltCharacters[1] },
  ],
};

interface PageProps {
  params: { id: string };
}

export default async function CompositionDetailPage({ params }: PageProps) {
  // 실제 구현 시 서버에서 데이터 가져오기
  // const supabase = createClient();
  // const { data: composition } = await supabase.from('compositions')...

  const composition = dummyComposition;

  if (!composition) {
    notFound();
  }

  const authorName = composition.author_profile?.nickname || composition.author_nickname || '익명';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 뒤로가기 */}
      <Link
        href="/compositions"
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        조합 목록으로
      </Link>

      {/* 헤더 */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {composition.tags.map((tag) => (
            <ContentTagBadge key={tag} tag={tag} />
          ))}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-100">
          {composition.title}
        </h1>

        <div className="flex items-center gap-4 text-sm text-zinc-400">
          <span>by {authorName}</span>
          <span className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            {formatRelativeTime(composition.created_at)}
          </span>
          <span className="flex items-center gap-1">
            <Eye className="w-4 h-4" />
            {formatNumber(composition.view_count)}
          </span>
          {composition.patch_version && (
            <span className="text-zinc-500">패치 {composition.patch_version}</span>
          )}
        </div>
      </div>

      {/* 캐릭터 슬롯 5개 */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-zinc-100">캐릭터 편성</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {composition.slots
            .sort((a, b) => a.slot_order - b.slot_order)
            .map((slot) => (
              <Card key={slot.id} className="p-4">
                <div className="flex flex-col items-center text-center space-y-3">
                  {/* 슬롯 번호 */}
                  <span className="text-xs font-medium text-zinc-500">
                    슬롯 {slot.slot_order}
                  </span>

                  {/* 캐릭터 아이콘 */}
                  <CharacterIcon character={slot.character} size="lg" />

                  {/* 캐릭터 이름 */}
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {slot.character.name_ko}
                  </h3>

                  {/* 뱃지 */}
                  <div className="flex flex-wrap gap-1 justify-center">
                    <ClassBadge charClass={slot.character.class} />
                    <PhaseBadge phase={slot.character.phase_type} />
                  </div>

                  <RarityBadge rarity={slot.character.rarity} />

                  {/* 무기 */}
                  {slot.weapon && (
                    <div className="text-xs text-zinc-400">
                      무기: {slot.weapon.name_ko}
                    </div>
                  )}

                  {/* 운용법 */}
                  {slot.role_note && (
                    <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                      {slot.role_note}
                    </p>
                  )}
                </div>
              </Card>
            ))}
        </div>
      </div>

      {/* 조합 설명 */}
      {composition.description && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-zinc-100">조합 가이드</h2>
          <Card className="p-6">
            <div className="prose prose-invert prose-sm max-w-none">
              {composition.description.split('\n').map((line, i) => {
                if (line.startsWith('## ')) {
                  return (
                    <h3 key={i} className="text-base font-semibold text-zinc-100 mt-6 mb-3 first:mt-0">
                      {line.replace('## ', '')}
                    </h3>
                  );
                }
                if (line.startsWith('- ')) {
                  return (
                    <li key={i} className="text-sm text-zinc-300 ml-4 list-disc">
                      {renderInlineMarkdown(line.replace('- ', ''))}
                    </li>
                  );
                }
                if (line.match(/^\d+\. /)) {
                  return (
                    <li key={i} className="text-sm text-zinc-300 ml-4 list-decimal">
                      {renderInlineMarkdown(line.replace(/^\d+\. /, ''))}
                    </li>
                  );
                }
                if (line.trim() === '') {
                  return <div key={i} className="h-2" />;
                }
                return (
                  <p key={i} className="text-sm text-zinc-300 leading-relaxed">
                    {renderInlineMarkdown(line)}
                  </p>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* 대체 캐릭터 */}
      {composition.alternatives.length > 0 && (
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-zinc-100">
            <RefreshCw className="w-5 h-5 text-amber-500" />
            대체 캐릭터
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {composition.alternatives.map((alt) => {
              const originalSlot = composition.slots.find(
                (s) => s.slot_order === alt.slot_order
              );
              return (
                <Card key={alt.id} className="p-4">
                  <div className="flex items-center gap-4">
                    {/* 원본 캐릭터 */}
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <CharacterIcon
                        character={originalSlot?.character || alt.character}
                        size="sm"
                        showBadges={false}
                      />
                      <span className="text-[10px] text-zinc-500">
                        {originalSlot?.character.name_ko}
                      </span>
                    </div>

                    {/* 화살표 */}
                    <span className="text-zinc-600 text-lg shrink-0">→</span>

                    {/* 대체 캐릭터 */}
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <CharacterIcon
                        character={alt.character}
                        size="sm"
                        showBadges={false}
                      />
                      <span className="text-[10px] text-zinc-400 font-medium">
                        {alt.character.name_ko}
                      </span>
                    </div>

                    {/* 대체 사유 */}
                    {alt.note && (
                      <p className="text-xs text-zinc-400 flex-1 min-w-0">
                        {alt.note}
                      </p>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* 투표 영역 */}
      <div className="flex items-center justify-center py-4">
        <div className="flex flex-col items-center gap-3">
          <span className="text-sm text-zinc-400">이 조합이 도움이 되었나요?</span>
          <VoteButtons
            compositionId={composition.id}
            initialUpvotes={composition.upvote_count}
            initialDownvotes={composition.downvote_count}
          />
        </div>
      </div>

      {/* 구분선 */}
      <hr className="border-zinc-800" />

      {/* 댓글 섹션 */}
      <CommentSection compositionId={composition.id} />
    </div>
  );
}

/** 인라인 마크다운 렌더링 (볼드 처리) */
function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="text-zinc-100 font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}
