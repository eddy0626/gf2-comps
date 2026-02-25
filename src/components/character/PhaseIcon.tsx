import { cn } from '@/lib/utils';
import { Zap, Droplets, FlaskConical, Snowflake, Flame, CircleDot } from 'lucide-react';
import type { PhaseType } from '@/lib/types/database';
import { PHASE_LABELS } from '@/lib/types/database';

interface PhaseIconProps {
  phase: PhaseType;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const iconSizeMap = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

const containerSizeMap = {
  xs: 'w-5 h-5',
  sm: 'w-6 h-6',
  md: 'w-7 h-7',
  lg: 'w-8 h-8',
};

const phaseColorMap: Record<PhaseType, string> = {
  electric: 'text-phase-electric bg-phase-electric/20',
  hydro: 'text-phase-hydro bg-phase-hydro/20',
  corrosion: 'text-phase-corrosion bg-phase-corrosion/20',
  freeze: 'text-phase-freeze bg-phase-freeze/20',
  burn: 'text-phase-burn bg-phase-burn/20',
  physical: 'text-phase-physical bg-phase-physical/20',
};

const PhaseIconComponent: Record<PhaseType, React.ElementType> = {
  electric: Zap,
  hydro: Droplets,
  corrosion: FlaskConical,
  freeze: Snowflake,
  burn: Flame,
  physical: CircleDot,
};

export function PhaseIcon({ phase, size = 'sm', showLabel = false, className }: PhaseIconProps) {
  const Icon = PhaseIconComponent[phase];

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <div
        className={cn(
          'rounded-full flex items-center justify-center',
          containerSizeMap[size],
          phaseColorMap[phase]
        )}
        title={PHASE_LABELS[phase]}
      >
        <Icon className={iconSizeMap[size]} />
      </div>
      {showLabel && (
        <span className={cn('text-xs font-medium', `text-phase-${phase}`)}>
          {PHASE_LABELS[phase]}
        </span>
      )}
    </div>
  );
}
