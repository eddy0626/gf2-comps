'use client';

import { useState, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  TouchSensor,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useRouter } from 'next/navigation';
import { Save, Trash2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CharacterIcon } from '@/components/character/CharacterIcon';
import { CharacterPool } from './CharacterPool';
import { SlotDropZone } from './SlotDropZone';
import { SlotDetailModal } from './SlotDetailModal';
import { CompositionForm } from './CompositionForm';
import { createClient } from '@/lib/supabase/client';
import type { Character, Weapon, ContentTag } from '@/lib/types/database';

interface SlotData {
  character: Character | null;
  weapon: Weapon | null;
  roleNote: string;
}

interface FormData {
  title: string;
  description: string;
  tags: ContentTag[];
  authorNickname: string;
  authorPassword: string;
}

interface CompositionBuilderProps {
  characters: Character[];
  weapons: Weapon[];
}

export function CompositionBuilder({ characters, weapons }: CompositionBuilderProps) {
  const router = useRouter();

  // 5개 슬롯 상태
  const [slots, setSlots] = useState<SlotData[]>(
    Array.from({ length: 5 }, () => ({
      character: null,
      weapon: null,
      roleNote: '',
    }))
  );

  // 폼 데이터
  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    tags: [],
    authorNickname: '',
    authorPassword: '',
  });

  // UI 상태
  const [activeCharacter, setActiveCharacter] = useState<Character | null>(null);
  const [detailModalSlot, setDetailModalSlot] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  // 선택된 캐릭터 ID 목록
  const selectedIds = slots
    .filter((s) => s.character !== null)
    .map((s) => s.character!.id);

  // dnd-kit 센서 설정
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    })
  );

  // 드래그 시작
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const character = event.active.data.current?.character as Character | undefined;
    if (character) {
      setActiveCharacter(character);
    }
  }, []);

  // 드래그 종료
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveCharacter(null);

      const { active, over } = event;
      if (!over) return;

      const character = active.data.current?.character as Character | undefined;
      const slotIndex = over.data.current?.slotIndex as number | undefined;

      if (character && slotIndex !== undefined) {
        setSlots((prev) => {
          const newSlots = [...prev];
          // 이미 선택된 캐릭터면 무시
          if (newSlots.some((s) => s.character?.id === character.id)) {
            return prev;
          }
          newSlots[slotIndex] = {
            character,
            weapon: null,
            roleNote: '',
          };
          return newSlots;
        });
      }
    },
    []
  );

  // 모바일: 탭으로 캐릭터 선택
  const handleCharacterSelect = useCallback(
    (character: Character) => {
      const emptySlotIndex = slots.findIndex((s) => s.character === null);
      if (emptySlotIndex === -1) return; // 슬롯이 모두 차있음

      setSlots((prev) => {
        const newSlots = [...prev];
        newSlots[emptySlotIndex] = {
          character,
          weapon: null,
          roleNote: '',
        };
        return newSlots;
      });
    },
    [slots]
  );

  // 슬롯에서 캐릭터 제거
  const handleRemoveSlot = useCallback((slotIndex: number) => {
    setSlots((prev) => {
      const newSlots = [...prev];
      newSlots[slotIndex] = { character: null, weapon: null, roleNote: '' };
      return newSlots;
    });
  }, []);

  // 슬롯 상세 설정 저장
  const handleSlotDetailSave = useCallback(
    (slotIndex: number, weaponId: string | null, roleNote: string) => {
      const weapon = weaponId ? weapons.find((w) => w.id === weaponId) || null : null;
      setSlots((prev) => {
        const newSlots = [...prev];
        newSlots[slotIndex] = {
          ...newSlots[slotIndex],
          weapon,
          roleNote,
        };
        return newSlots;
      });
    },
    [weapons]
  );

  // 전체 폼 유효성 검증
  const validate = (): string[] => {
    const errs: string[] = [];
    if (!formData.title.trim()) errs.push('조합 이름을 입력해주세요.');
    if (formData.tags.length === 0) errs.push('콘텐츠 태그를 1개 이상 선택해주세요.');

    const filledSlots = slots.filter((s) => s.character !== null);
    if (filledSlots.length < 4) errs.push('캐릭터를 4명 이상 배치해주세요.');

    if (!formData.authorNickname.trim()) errs.push('닉네임을 입력해주세요.');
    if (!formData.authorPassword || formData.authorPassword.length < 4) {
      errs.push('비밀번호를 4자 이상 입력해주세요.');
    }

    return errs;
  };

  // 제출
  const handleSubmit = async () => {
    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors([]);
    setIsSubmitting(true);

    try {
      const supabase = createClient();

      // 조합 생성
      const { data: composition, error: compError } = await supabase
        .from('compositions')
        .insert({
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          author_nickname: formData.authorNickname.trim(),
          author_password_hash: formData.authorPassword, // 서버에서 해시 처리
        })
        .select()
        .single();

      if (compError) throw compError;

      // 태그 저장
      const tagInserts = formData.tags.map((tag) => ({
        composition_id: composition.id,
        tag,
      }));
      await supabase.from('composition_tags').insert(tagInserts);

      // 슬롯 저장
      const slotInserts = slots
        .filter((s) => s.character !== null)
        .map((s, i) => ({
          composition_id: composition.id,
          slot_order: i + 1,
          character_id: s.character!.id,
          weapon_id: s.weapon?.id || null,
          role_note: s.roleNote || null,
        }));
      await supabase.from('composition_slots').insert(slotInserts);

      // 상세 페이지로 이동
      router.push(`/compositions/${composition.id}`);
    } catch (err) {
      setErrors(['조합 등록에 실패했습니다. 다시 시도해주세요.']);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 전체 초기화
  const handleReset = () => {
    setSlots(Array.from({ length: 5 }, () => ({ character: null, weapon: null, roleNote: '' })));
    setFormData({
      title: '',
      description: '',
      tags: [],
      authorNickname: '',
      authorPassword: '',
    });
    setErrors([]);
  };

  // 현재 열려있는 슬롯의 캐릭터에 맞는 무기 필터
  const detailCharacter = detailModalSlot !== null ? slots[detailModalSlot].character : null;
  const detailWeapons = detailCharacter
    ? weapons.filter(
        (w) => w.character_id === null || w.character_id === detailCharacter.id
      )
    : [];

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="space-y-8">
        {/* 뒤로가기 */}
        <Link
          href="/compositions"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          조합 목록으로
        </Link>

        <h1 className="text-2xl font-bold text-zinc-100">새 조합 등록</h1>

        {/* 빌더 영역 */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* 좌측: 캐릭터 풀 */}
          <div className="lg:w-80 shrink-0">
            <Card className="p-4 lg:sticky lg:top-24">
              <CharacterPool
                characters={characters}
                selectedIds={selectedIds}
                onSelect={handleCharacterSelect}
              />
            </Card>
          </div>

          {/* 우측: 슬롯 + 폼 */}
          <div className="flex-1 space-y-8">
            {/* 5개 슬롯 */}
            <div>
              <h2 className="text-lg font-semibold text-zinc-100 mb-4">
                팀 편성 <span className="text-sm font-normal text-zinc-500">({selectedIds.length}/5)</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {slots.map((slot, i) => (
                  <SlotDropZone
                    key={i}
                    slotIndex={i}
                    slotData={slot}
                    onRemove={() => handleRemoveSlot(i)}
                    onSettings={() => setDetailModalSlot(i)}
                  />
                ))}
              </div>
            </div>

            {/* 조합 정보 폼 */}
            <Card className="p-6">
              <CompositionForm
                formData={formData}
                onChange={setFormData}
                isLoggedIn={false}
              />
            </Card>

            {/* 에러 메시지 */}
            {errors.length > 0 && (
              <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 space-y-1">
                {errors.map((err, i) => (
                  <p key={i} className="text-sm text-red-400">{err}</p>
                ))}
              </div>
            )}

            {/* 액션 버튼 */}
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={handleReset}>
                <Trash2 className="w-4 h-4" />
                초기화
              </Button>
              <Button
                onClick={handleSubmit}
                loading={isSubmitting}
                disabled={selectedIds.length < 4}
                size="lg"
              >
                <Save className="w-5 h-5" />
                조합 등록하기
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 드래그 오버레이 */}
      <DragOverlay>
        {activeCharacter && (
          <div className="drag-overlay p-2 rounded-lg bg-zinc-900 border border-amber-500/50 shadow-xl">
            <div className="flex flex-col items-center gap-1">
              <CharacterIcon character={activeCharacter} size="md" showBadges={false} />
              <span className="text-xs text-zinc-300 font-medium">
                {activeCharacter.name_ko}
              </span>
            </div>
          </div>
        )}
      </DragOverlay>

      {/* 슬롯 상세 설정 모달 */}
      {detailModalSlot !== null && detailCharacter && (
        <SlotDetailModal
          isOpen={true}
          onClose={() => setDetailModalSlot(null)}
          character={detailCharacter}
          weapons={detailWeapons}
          currentWeaponId={slots[detailModalSlot].weapon?.id || null}
          currentRoleNote={slots[detailModalSlot].roleNote}
          onSave={(weaponId, roleNote) =>
            handleSlotDetailSave(detailModalSlot, weaponId, roleNote)
          }
        />
      )}
    </DndContext>
  );
}
