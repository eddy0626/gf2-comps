import { cn } from '@/lib/utils';
import type {
  ContentTag,
  CharacterClass,
  PhaseType,
  RarityType,
  TierGrade,
} from '@/lib/types/database';
import {
  CONTENT_TAG_LABELS,
  CLASS_LABELS,
  PHASE_LABELS,
  RARITY_LABELS,
} from '@/lib/types/database';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'outline';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'tag-badge',
        variant === 'default'
          ? 'bg-zinc-800 text-zinc-300'
          : 'border border-zinc-700 text-zinc-400',
        className
      )}
    >
      {children}
    </span>
  );
}

/** 콘텐츠 태그 뱃지 */
export function ContentTagBadge({ tag }: { tag: ContentTag }) {
  const tagColors: Record<ContentTag, string> = {
    story: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    supply: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
    simulation: 'bg-violet-500/15 text-violet-400 border border-violet-500/30',
    pvp: 'bg-red-500/15 text-red-400 border border-red-500/30',
    guild_raid: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    event: 'bg-pink-500/15 text-pink-400 border border-pink-500/30',
  };

  return (
    <span className={cn('tag-badge', tagColors[tag])}>
      {CONTENT_TAG_LABELS[tag]}
    </span>
  );
}

/** 클래스 뱃지 */
export function ClassBadge({ charClass }: { charClass: CharacterClass }) {
  const classColors: Record<CharacterClass, string> = {
    bulwark: 'bg-class-bulwark/15 text-class-bulwark',
    sentinel: 'bg-class-sentinel/15 text-class-sentinel',
    vanguard: 'bg-class-vanguard/15 text-class-vanguard',
    support: 'bg-class-support/15 text-class-support',
  };

  return (
    <span className={cn('tag-badge', classColors[charClass])}>
      {CLASS_LABELS[charClass]}
    </span>
  );
}

/** 위상 속성 뱃지 */
export function PhaseBadge({ phase }: { phase: PhaseType }) {
  const phaseColors: Record<PhaseType, string> = {
    electric: 'bg-phase-electric/15 text-phase-electric',
    hydro: 'bg-phase-hydro/15 text-phase-hydro',
    corrosion: 'bg-phase-corrosion/15 text-phase-corrosion',
    freeze: 'bg-phase-freeze/15 text-phase-freeze',
    burn: 'bg-phase-burn/15 text-phase-burn',
    physical: 'bg-phase-physical/15 text-phase-physical',
  };

  return (
    <span className={cn('tag-badge', phaseColors[phase])}>
      {PHASE_LABELS[phase]}
    </span>
  );
}

/** 레어리티 뱃지 */
export function RarityBadge({ rarity }: { rarity: RarityType }) {
  const rarityColors: Record<RarityType, string> = {
    elite: 'bg-rarity-elite/15 text-rarity-elite',
    standard: 'bg-rarity-standard/15 text-rarity-standard',
  };

  return (
    <span className={cn('tag-badge', rarityColors[rarity])}>
      {RARITY_LABELS[rarity]}
    </span>
  );
}

/** 티어 뱃지 */
export function TierBadge({ tier }: { tier: TierGrade }) {
  const tierColors: Record<TierGrade, string> = {
    S: 'bg-red-500/15 text-red-400 border border-red-500/30 font-bold',
    A: 'bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold',
    B: 'bg-blue-500/15 text-blue-400 border border-blue-500/30',
    C: 'bg-green-500/15 text-green-400 border border-green-500/30',
    D: 'bg-zinc-500/15 text-zinc-400 border border-zinc-500/30',
  };

  return (
    <span className={cn('tag-badge text-sm px-3 py-1', tierColors[tier])}>
      {tier}
    </span>
  );
}
