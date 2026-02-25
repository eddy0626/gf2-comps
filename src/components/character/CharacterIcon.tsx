import Image from 'next/image';
import { cn } from '@/lib/utils';
import { getRarityRingClass } from '@/lib/utils';
import type { Character, CharacterClass, PhaseType, RarityType } from '@/lib/types/database';
import { ClassIcon } from './ClassIcon';
import { PhaseIcon } from './PhaseIcon';

interface CharacterIconProps {
  character: Pick<Character, 'name_ko' | 'thumbnail_url' | 'class' | 'phase_type' | 'rarity'>;
  size?: 'sm' | 'md' | 'lg';
  showBadges?: boolean;
  className?: string;
}

const sizeMap = {
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
};

const pixelSizeMap = {
  sm: 40,
  md: 56,
  lg: 80,
};

export function CharacterIcon({
  character,
  size = 'md',
  showBadges = true,
  className,
}: CharacterIconProps) {
  return (
    <div className={cn('relative inline-flex flex-col items-center', className)}>
      {/* 캐릭터 초상화 */}
      <div
        className={cn(
          'rounded-full overflow-hidden bg-zinc-800 ring-2 flex items-center justify-center',
          sizeMap[size],
          getRarityRingClass(character.rarity)
        )}
      >
        {character.thumbnail_url ? (
          <Image
            src={character.thumbnail_url}
            alt={character.name_ko}
            width={pixelSizeMap[size]}
            height={pixelSizeMap[size]}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-zinc-500 text-xs font-medium">
            {character.name_ko.charAt(0)}
          </span>
        )}
      </div>

      {/* 뱃지: 클래스 + 속성 */}
      {showBadges && (
        <>
          {/* 클래스 배지 (좌하단) */}
          <div className="absolute -bottom-0.5 -left-1">
            <ClassIcon charClass={character.class} size="xs" />
          </div>

          {/* 속성 배지 (우하단) */}
          <div className="absolute -bottom-0.5 -right-1">
            <PhaseIcon phase={character.phase_type} size="xs" />
          </div>
        </>
      )}
    </div>
  );
}

/** 빈 캐릭터 슬롯 아이콘 */
export function EmptyCharacterIcon({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div
      className={cn(
        'rounded-full border-2 border-dashed border-zinc-700 bg-zinc-900',
        'flex items-center justify-center',
        sizeMap[size]
      )}
    >
      <span className="text-zinc-600 text-lg">+</span>
    </div>
  );
}
