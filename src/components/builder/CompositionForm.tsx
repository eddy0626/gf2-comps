'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import type { ContentTag } from '@/lib/types/database';
import { CONTENT_TAG_LABELS } from '@/lib/types/database';

const contentTags: ContentTag[] = ['story', 'supply', 'simulation', 'pvp', 'guild_raid', 'event'];

interface CompositionFormData {
  title: string;
  description: string;
  tags: ContentTag[];
  authorNickname: string;
  authorPassword: string;
}

interface CompositionFormProps {
  formData: CompositionFormData;
  onChange: (data: CompositionFormData) => void;
  isLoggedIn: boolean;
}

export function CompositionForm({ formData, onChange, isLoggedIn }: CompositionFormProps) {
  const toggleTag = (tag: ContentTag) => {
    const newTags = formData.tags.includes(tag)
      ? formData.tags.filter((t) => t !== tag)
      : [...formData.tags, tag];
    onChange({ ...formData, tags: newTags });
  };

  return (
    <div className="space-y-6">
      {/* 조합 제목 */}
      <Input
        label="조합 이름 *"
        placeholder="예: 연소 올인 딜 조합, PvP 빙결 CC 덱"
        value={formData.title}
        onChange={(e) => onChange({ ...formData, title: e.target.value })}
        error={formData.title.length > 200 ? '200자 이내로 입력해주세요.' : undefined}
      />

      {/* 콘텐츠 태그 */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-zinc-400">
          콘텐츠 태그 * <span className="text-xs text-zinc-500">(복수 선택 가능)</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {contentTags.map((tag) => {
            const isActive = formData.tags.includes(tag);
            const tagColorClasses: Record<ContentTag, string> = {
              story: isActive ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50' : '',
              supply: isActive ? 'bg-blue-500/20 text-blue-400 border-blue-500/50' : '',
              simulation: isActive ? 'bg-violet-500/20 text-violet-400 border-violet-500/50' : '',
              pvp: isActive ? 'bg-red-500/20 text-red-400 border-red-500/50' : '',
              guild_raid: isActive ? 'bg-amber-500/20 text-amber-400 border-amber-500/50' : '',
              event: isActive ? 'bg-pink-500/20 text-pink-400 border-pink-500/50' : '',
            };

            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium border transition-all',
                  isActive
                    ? tagColorClasses[tag]
                    : 'border-zinc-700 text-zinc-400 hover:border-zinc-600 hover:text-zinc-300'
                )}
              >
                {CONTENT_TAG_LABELS[tag]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 조합 설명 */}
      <Textarea
        label="조합 설명"
        placeholder="전투 순서, 운용 가이드, 팁 등을 자유롭게 작성하세요. 마크다운 문법을 지원합니다."
        value={formData.description}
        onChange={(e) => onChange({ ...formData, description: e.target.value })}
        rows={8}
      />

      {/* 비회원 정보 */}
      {!isLoggedIn && (
        <div className="space-y-3 p-4 bg-zinc-800/50 rounded-xl border border-zinc-700">
          <h4 className="text-sm font-medium text-zinc-300">
            작성자 정보 <span className="text-xs text-zinc-500">(비회원)</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="닉네임 *"
              placeholder="2~20자"
              value={formData.authorNickname}
              onChange={(e) => onChange({ ...formData, authorNickname: e.target.value })}
            />
            <Input
              label="비밀번호 *"
              type="password"
              placeholder="수정/삭제 시 필요 (4자 이상)"
              value={formData.authorPassword}
              onChange={(e) => onChange({ ...formData, authorPassword: e.target.value })}
            />
          </div>
          <p className="text-xs text-zinc-500">
            비밀번호는 조합 수정/삭제 시 본인 확인용으로 사용됩니다.
          </p>
        </div>
      )}
    </div>
  );
}
