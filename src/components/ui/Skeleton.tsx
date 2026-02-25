import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-lg bg-zinc-800',
        className
      )}
    />
  );
}

/** 조합 카드 스켈레톤 */
export function CompositionCardSkeleton() {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 space-y-4">
      {/* 제목 + 태그 */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-16" />
      </div>

      {/* 캐릭터 초상화 */}
      <div className="flex items-center gap-3 justify-center py-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="w-12 h-12 rounded-full" />
        ))}
      </div>

      {/* 클래스 아이콘 */}
      <div className="flex items-center gap-3 justify-center">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-8" />
        ))}
      </div>

      {/* 통계 + 작성자 */}
      <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 w-10" />
          <Skeleton className="h-4 w-10" />
        </div>
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

/** 캐릭터 아이콘 스켈레톤 */
export function CharacterIconSkeleton() {
  return <Skeleton className="w-14 h-14 rounded-full" />;
}
