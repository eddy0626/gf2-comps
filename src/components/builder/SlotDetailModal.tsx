'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { ClassBadge, PhaseBadge, RarityBadge } from '@/components/ui/Badge';
import type { Character, Weapon } from '@/lib/types/database';

interface SlotDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  character: Character;
  weapons: Weapon[];
  currentWeaponId: string | null;
  currentRoleNote: string;
  onSave: (weaponId: string | null, roleNote: string) => void;
}

export function SlotDetailModal({
  isOpen,
  onClose,
  character,
  weapons,
  currentWeaponId,
  currentRoleNote,
  onSave,
}: SlotDetailModalProps) {
  const [weaponId, setWeaponId] = useState<string | null>(currentWeaponId);
  const [roleNote, setRoleNote] = useState(currentRoleNote);

  const handleSave = () => {
    onSave(weaponId, roleNote);
    onClose();
  };

  const weaponOptions = [
    { value: '', label: '무기 미선택' },
    ...weapons.map((w) => ({ value: w.id, label: w.name_ko })),
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="슬롯 상세 설정" size="md">
      <div className="space-y-6">
        {/* 캐릭터 정보 */}
        <div className="flex items-center gap-4 p-4 bg-zinc-800/50 rounded-lg">
          <CharacterIcon character={character} size="lg" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-zinc-100">
              {character.name_ko}
            </h3>
            {character.name_en && (
              <p className="text-xs text-zinc-500">{character.name_en}</p>
            )}
            <div className="flex gap-1.5">
              <ClassBadge charClass={character.class} />
              <PhaseBadge phase={character.phase_type} />
              <RarityBadge rarity={character.rarity} />
            </div>
          </div>
        </div>

        {/* 무기 선택 */}
        <Select
          label="추천 무기"
          options={weaponOptions}
          value={weaponId || ''}
          onChange={(e) => setWeaponId(e.target.value || null)}
        />

        {/* 운용법 메모 */}
        <Textarea
          label="운용법 메모"
          placeholder="이 캐릭터의 역할, 스킬 사용 순서, 주의사항 등을 적어주세요..."
          value={roleNote}
          onChange={(e) => setRoleNote(e.target.value)}
          rows={4}
        />

        {/* 액션 */}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            취소
          </Button>
          <Button onClick={handleSave}>
            저장
          </Button>
        </div>
      </div>
    </Modal>
  );
}
