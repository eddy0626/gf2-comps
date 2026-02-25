'use client';

import { useState, useCallback } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import type { VoteType } from '@/lib/types/database';

interface VoteButtonsProps {
  compositionId: string;
  initialUpvotes: number;
  initialDownvotes: number;
  initialUserVote?: VoteType | null;
}

export function VoteButtons({
  compositionId,
  initialUpvotes,
  initialDownvotes,
  initialUserVote = null,
}: VoteButtonsProps) {
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [downvotes, setDownvotes] = useState(initialDownvotes);
  const [userVote, setUserVote] = useState<VoteType | null>(initialUserVote);
  const [isLoading, setIsLoading] = useState(false);
  const [animating, setAnimating] = useState<VoteType | null>(null);

  const handleVote = useCallback(
    async (type: VoteType) => {
      if (isLoading) return;
      setIsLoading(true);

      // 낙관적 업데이트
      const prevUpvotes = upvotes;
      const prevDownvotes = downvotes;
      const prevUserVote = userVote;

      if (userVote === type) {
        // 투표 취소
        setUserVote(null);
        if (type === 'up') setUpvotes((v) => v - 1);
        else setDownvotes((v) => v - 1);
      } else {
        // 새 투표 또는 변경
        if (userVote === 'up') setUpvotes((v) => v - 1);
        if (userVote === 'down') setDownvotes((v) => v - 1);
        setUserVote(type);
        if (type === 'up') setUpvotes((v) => v + 1);
        else setDownvotes((v) => v + 1);
      }

      // 애니메이션 트리거
      setAnimating(type);
      setTimeout(() => setAnimating(null), 300);

      try {
        const supabase = createClient();

        if (userVote === type) {
          // 투표 삭제
          await supabase
            .from('composition_votes')
            .delete()
            .eq('composition_id', compositionId)
            .eq('vote_type', type);
        } else if (userVote) {
          // 투표 변경
          await supabase
            .from('composition_votes')
            .update({ vote_type: type })
            .eq('composition_id', compositionId);
        } else {
          // 새 투표
          await supabase.from('composition_votes').insert({
            composition_id: compositionId,
            vote_type: type,
          });
        }
      } catch {
        // 롤백
        setUpvotes(prevUpvotes);
        setDownvotes(prevDownvotes);
        setUserVote(prevUserVote);
      } finally {
        setIsLoading(false);
      }
    },
    [compositionId, upvotes, downvotes, userVote, isLoading]
  );

  return (
    <div className="flex items-center gap-2">
      {/* 추천 버튼 */}
      <button
        type="button"
        onClick={() => handleVote('up')}
        disabled={isLoading}
        className={cn(
          'vote-btn',
          userVote === 'up'
            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200',
          animating === 'up' && 'animate-vote-pop'
        )}
        aria-label="추천"
      >
        <ThumbsUp className="w-4 h-4" />
        <span className="text-sm font-medium">{upvotes}</span>
      </button>

      {/* 비추천 버튼 */}
      <button
        type="button"
        onClick={() => handleVote('down')}
        disabled={isLoading}
        className={cn(
          'vote-btn',
          userVote === 'down'
            ? 'bg-red-500/15 text-red-400 border border-red-500/30'
            : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200',
          animating === 'down' && 'animate-vote-pop'
        )}
        aria-label="비추천"
      >
        <ThumbsDown className="w-4 h-4" />
        <span className="text-sm font-medium">{downvotes}</span>
      </button>
    </div>
  );
}
