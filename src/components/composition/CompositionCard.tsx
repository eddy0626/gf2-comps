import Link from 'next/link';
import { ThumbsUp, ThumbsDown, MessageCircle, Eye } from 'lucide-react';
import { cn, formatRelativeTime, formatNumber } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { ContentTagBadge } from '@/components/ui/Badge';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { ClassIcon } from '@/components/character/ClassIcon';
import type { CompositionWithDetails, ContentTag, Character } from '@/lib/types/database';
import { CLASS_LABELS } from '@/lib/types/database';

interface CompositionCardProps {
  composition: CompositionWithDetails;
}

export function CompositionCard({ composition }: CompositionCardProps) {
  const authorName =
    composition.author_profile?.nickname || composition.author_nickname || '익명';

  return (
    <Link href={`/compositions/${composition.id}`}>
      <Card hoverable className="h-full">
        <div className="p-4 space-y-3">
          {/* 제목 + 태그 */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-100 line-clamp-2 flex-1">
              {composition.title}
            </h3>
            <div className="flex flex-wrap gap-1 shrink-0">
              {composition.tags.slice(0, 2).map((tag) => (
                <ContentTagBadge key={tag} tag={tag} />
              ))}
            </div>
          </div>

          {/* 캐릭터 초상화 */}
          <div className="flex items-center justify-center gap-2 sm:gap-3 py-2">
            {composition.slots
              .sort((a, b) => a.slot_order - b.slot_order)
              .map((slot) => (
                <div key={slot.id} className="flex flex-col items-center gap-1">
                  <CharacterIcon
                    character={slot.character}
                    size="md"
                    showBadges={false}
                  />
                </div>
              ))}
          </div>

          {/* 클래스 아이콘 */}
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {composition.slots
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

          {/* 통계 + 작성자 */}
          <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
            <div className="flex items-center gap-3 text-xs text-zinc-400">
              <span className="flex items-center gap-1">
                <ThumbsUp className="w-3.5 h-3.5" />
                {formatNumber(composition.upvote_count)}
              </span>
              <span className="flex items-center gap-1">
                <ThumbsDown className="w-3.5 h-3.5" />
                {formatNumber(composition.downvote_count)}
              </span>
              {composition.comment_count !== undefined && (
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {formatNumber(composition.comment_count)}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {formatNumber(composition.view_count)}
              </span>
            </div>
            <span className="text-xs text-zinc-500">
              {authorName} · {formatRelativeTime(composition.created_at)}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

/** 더미 데이터로 미리보기 표시용 */
export function CompositionCardPlaceholder() {
  const dummyCharacters: Pick<Character, 'name_ko' | 'thumbnail_url' | 'class' | 'phase_type' | 'rarity'>[] = [
    { name_ko: '콜트', thumbnail_url: null, class: 'sentinel', phase_type: 'burn', rarity: 'elite' },
    { name_ko: '크로카', thumbnail_url: null, class: 'support', phase_type: 'hydro', rarity: 'elite' },
    { name_ko: '사쿠야', thumbnail_url: null, class: 'vanguard', phase_type: 'electric', rarity: 'elite' },
    { name_ko: '첸시', thumbnail_url: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite' },
    { name_ko: '모신나강', thumbnail_url: null, class: 'sentinel', phase_type: 'corrosion', rarity: 'standard' },
  ];

  return (
    <Card hoverable className="h-full opacity-60">
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-400">
            예시 조합
          </h3>
        </div>
        <div className="flex items-center justify-center gap-2 sm:gap-3 py-2">
          {dummyCharacters.map((char, i) => (
            <CharacterIcon key={i} character={char} size="md" showBadges={false} />
          ))}
        </div>
        <div className="flex items-center justify-center gap-2 sm:gap-3">
          {dummyCharacters.map((char, i) => (
            <ClassIcon key={i} charClass={char.class} size="xs" />
          ))}
        </div>
      </div>
    </Card>
  );
}
