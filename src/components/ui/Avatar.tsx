import Image from 'next/image';
import { cn } from '@/lib/utils';
import { User } from 'lucide-react';

interface AvatarProps {
  src?: string | null;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  borderColor?: string;
}

const sizeMap = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

const iconSizeMap = {
  xs: 'w-3 h-3',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-7 h-7',
  xl: 'w-10 h-10',
};

const pixelSizeMap = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 80,
};

export function Avatar({ src, alt, size = 'md', className, borderColor }: AvatarProps) {
  return (
    <div
      className={cn(
        'rounded-full overflow-hidden bg-zinc-800 flex items-center justify-center shrink-0',
        sizeMap[size],
        borderColor && `ring-2 ${borderColor}`,
        className
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          width={pixelSizeMap[size]}
          height={pixelSizeMap[size]}
          className="w-full h-full object-cover"
        />
      ) : (
        <User className={cn('text-zinc-500', iconSizeMap[size])} />
      )}
    </div>
  );
}
