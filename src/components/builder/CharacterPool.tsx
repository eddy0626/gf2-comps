'use client';

import { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import { cn, getRarityRingClass } from '@/lib/utils';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { ClassIcon } from '@/components/character/ClassIcon';
import { PhaseIcon } from '@/components/character/PhaseIcon';
import type { Character, CharacterClass, PhaseType } from '@/lib/types/database';
import { CLASS_LABELS, PHASE_LABELS } from '@/lib/types/database';

interface CharacterPoolProps {
  characters: Character[];
  selectedIds: string[];
  onSelect?: (character: Character) => void;
}

const classes: CharacterClass[] = ['bulwark', 'sentinel', 'vanguard', 'support'];
const phases: PhaseType[] = ['electric', 'hydro', 'corrosion', 'freeze', 'burn', 'physical'];

export function CharacterPool({ characters, selectedIds, onSelect }: CharacterPoolProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<CharacterClass | null>(null);
  const [phaseFilter, setPhaseFilter] = useState<PhaseType | null>(null);

  const filteredCharacters = useMemo(() => {
    return characters.filter((char) => {
      if (search && !char.name_ko.includes(search) && !(char.name_en || '').toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      if (classFilter && char.class !== classFilter) return false;
      if (phaseFilter && char.phase_type !== phaseFilter) return false;
      return true;
    });
  }, [characters, search, classFilter, phaseFilter]);

  const hasActiveFilter = search || classFilter || phaseFilter;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-zinc-200">캐릭터 선택</h3>

      {/* 검색 */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        <input
          type="text"
          placeholder="캐릭터 검색..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800
                     text-sm text-zinc-100 placeholder:text-zinc-500
                     focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 클래스 필터 */}
      <div className="flex flex-wrap gap-1.5">
        {classes.map((cls) => (
          <button
            key={cls}
            type="button"
            onClick={() => setClassFilter(classFilter === cls ? null : cls)}
            className={cn(
              'px-2 py-1 rounded-md text-xs font-medium transition-all',
              classFilter === cls
                ? `bg-class-${cls}/20 text-class-${cls} ring-1 ring-class-${cls}/50`
                : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
            )}
          >
            {CLASS_LABELS[cls]}
          </button>
        ))}
      </div>

      {/* 속성 필터 */}
      <div className="flex flex-wrap gap-1.5">
        {phases.map((phase) => (
          <button
            key={phase}
            type="button"
            onClick={() => setPhaseFilter(phaseFilter === phase ? null : phase)}
            className={cn(
              'px-2 py-1 rounded-md text-xs font-medium transition-all',
              phaseFilter === phase
                ? `bg-phase-${phase}/20 text-phase-${phase} ring-1 ring-phase-${phase}/50`
                : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
            )}
          >
            {PHASE_LABELS[phase]}
          </button>
        ))}
      </div>

      {hasActiveFilter && (
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setClassFilter(null);
            setPhaseFilter(null);
          }}
          className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          필터 초기화
        </button>
      )}

      {/* 캐릭터 그리드 */}
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-4 lg:grid-cols-5 gap-2 max-h-[400px] overflow-y-auto custom-scrollbar pr-1">
        {filteredCharacters.map((character) => {
          const isSelected = selectedIds.includes(character.id);
          return (
            <DraggableCharacter
              key={character.id}
              character={character}
              isSelected={isSelected}
              onSelect={onSelect}
            />
          );
        })}
        {filteredCharacters.length === 0 && (
          <div className="col-span-full py-8 text-center text-zinc-500 text-sm">
            조건에 맞는 캐릭터가 없습니다.
          </div>
        )}
      </div>
    </div>
  );
}

/** 드래그 가능한 캐릭터 카드 */
function DraggableCharacter({
  character,
  isSelected,
  onSelect,
}: {
  character: Character;
  isSelected: boolean;
  onSelect?: (character: Character) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `character-${character.id}`,
    data: { character },
    disabled: isSelected,
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        'flex flex-col items-center gap-1 p-2 rounded-lg transition-all cursor-grab active:cursor-grabbing',
        isSelected
          ? 'opacity-30 cursor-not-allowed'
          : 'hover:bg-zinc-800',
        isDragging && 'drag-overlay z-50'
      )}
      onClick={() => {
        if (!isSelected && onSelect) {
          onSelect(character);
        }
      }}
    >
      <CharacterIcon character={character} size="sm" showBadges={false} />
      <span className="text-[10px] text-zinc-400 text-center truncate w-full">
        {character.name_ko}
      </span>
    </div>
  );
}
