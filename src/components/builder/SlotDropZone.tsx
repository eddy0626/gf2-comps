'use client';

import { useDroppable } from '@dnd-kit/core';
import { X, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CharacterIcon, EmptyCharacterIcon } from '@/components/character/CharacterIcon';
import { ClassIcon } from '@/components/character/ClassIcon';
import { PhaseBadge, ClassBadge } from '@/components/ui/Badge';
import type { Character, Weapon } from '@/lib/types/database';
import { CLASS_LABELS } from '@/lib/types/database';

interface SlotData {
  character: Character | null;
  weapon: Weapon | null;
  roleNote: string;
}

interface SlotDropZoneProps {
  slotIndex: number;
  slotData: SlotData;
  onRemove: () => void;
  onSettings: () => void;
}

export function SlotDropZone({ slotIndex, slotData, onRemove, onSettings }: SlotDropZoneProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: `slot-${slotIndex}`,
    data: { slotIndex },
  });

  const hasCharacter = slotData.character !== null;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'relative rounded-xl border-2 transition-all duration-200 min-h-[160px]',
        hasCharacter
          ? 'border-zinc-700 bg-zinc-900'
          : 'border-dashed border-zinc-700 bg-zinc-900/50',
        isOver && !hasCharacter && 'border-amber-500 bg-amber-500/5 scale-[1.02]',
        isOver && hasCharacter && 'border-amber-500/50'
      )}
    >
      {/* 슬롯 번호 */}
      <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center">
        <span className="text-xs font-bold text-zinc-400">{slotIndex + 1}</span>
      </div>

      {hasCharacter ? (
        /* 채워진 슬롯 */
        <div className="p-4 pt-10 flex flex-col items-center gap-2">
          {/* 제거 버튼 */}
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-2 right-2 p-1 rounded-full bg-zinc-800 text-zinc-400
                       hover:bg-red-500/20 hover:text-red-400 transition-colors"
            aria-label="캐릭터 제거"
          >
            <X className="w-4 h-4" />
          </button>

          {/* 설정 버튼 */}
          <button
            type="button"
            onClick={onSettings}
            className="absolute top-2 right-9 p-1 rounded-full bg-zinc-800 text-zinc-400
                       hover:bg-amber-500/20 hover:text-amber-400 transition-colors"
            aria-label="슬롯 설정"
          >
            <Settings className="w-4 h-4" />
          </button>

          <CharacterIcon character={slotData.character!} size="lg" />
          <h4 className="text-sm font-semibold text-zinc-100">
            {slotData.character!.name_ko}
          </h4>

          <div className="flex gap-1">
            <ClassBadge charClass={slotData.character!.class} />
            <PhaseBadge phase={slotData.character!.phase_type} />
          </div>

          {slotData.weapon && (
            <span className="text-xs text-zinc-400">
              {slotData.weapon.name_ko}
            </span>
          )}

          {slotData.roleNote && (
            <p className="text-xs text-zinc-500 text-center line-clamp-2 mt-1">
              {slotData.roleNote}
            </p>
          )}
        </div>
      ) : (
        /* 빈 슬롯 */
        <div className="h-full flex flex-col items-center justify-center gap-2 p-4 pt-10">
          <EmptyCharacterIcon size="lg" />
          <span className="text-xs text-zinc-600">
            {isOver ? '여기에 놓기' : '캐릭터를 드래그하세요'}
          </span>
        </div>
      )}
    </div>
  );
}
