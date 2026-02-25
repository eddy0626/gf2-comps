import { cn } from '@/lib/utils';
import { Shield, Sword, Swords, Heart } from 'lucide-react';
import type { CharacterClass } from '@/lib/types/database';
import { CLASS_LABELS } from '@/lib/types/database';

interface ClassIconProps {
  charClass: CharacterClass;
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

const classColorMap: Record<CharacterClass, string> = {
  bulwark: 'text-class-bulwark bg-class-bulwark/20',
  sentinel: 'text-class-sentinel bg-class-sentinel/20',
  vanguard: 'text-class-vanguard bg-class-vanguard/20',
  support: 'text-class-support bg-class-support/20',
};

const ClassIconComponent: Record<CharacterClass, React.ElementType> = {
  bulwark: Shield,
  sentinel: Sword,
  vanguard: Swords,
  support: Heart,
};

export function ClassIcon({ charClass, size = 'sm', showLabel = false, className }: ClassIconProps) {
  const Icon = ClassIconComponent[charClass];

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <div
        className={cn(
          'rounded-full flex items-center justify-center',
          containerSizeMap[size],
          classColorMap[charClass]
        )}
        title={CLASS_LABELS[charClass]}
      >
        <Icon className={iconSizeMap[size]} />
      </div>
      {showLabel && (
        <span className={cn('text-xs font-medium', `text-class-${charClass}`)}>
          {CLASS_LABELS[charClass]}
        </span>
      )}
    </div>
  );
}
