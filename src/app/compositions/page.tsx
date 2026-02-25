import Link from 'next/link';
import { Filter, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ContentTagBadge, ClassBadge, PhaseBadge } from '@/components/ui/Badge';
import { CompositionCard } from '@/components/composition/CompositionCard';
import type {
  CompositionWithDetails,
  ContentTag,
  CharacterClass,
  PhaseType,
  Character,
} from '@/lib/types/database';
import {
  CONTENT_TAG_LABELS,
  CLASS_LABELS,
  PHASE_LABELS,
} from '@/lib/types/database';
import { cn } from '@/lib/utils';

// 더미 캐릭터 데이터
const dummyCharacters: Character[] = [
  { id: '1', name_ko: '콜트', name_en: 'Colphne', name_cn: null, class: 'support', phase_type: 'burn', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '2', name_ko: '크로카', name_en: 'Krolik', name_cn: null, class: 'sentinel', phase_type: 'hydro', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '3', name_ko: '사쿠야', name_en: 'Sakuya', name_cn: null, class: 'vanguard', phase_type: 'electric', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '4', name_ko: '첸시', name_en: 'Cheeta', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '5', name_ko: '모신나강', name_en: 'Mosin-Nagant', name_cn: null, class: 'sentinel', phase_type: 'corrosion', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '6', name_ko: '톨로로', name_en: 'Tololo', name_cn: null, class: 'support', phase_type: 'electric', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '7', name_ko: '수오미', name_en: 'Suomi', name_cn: null, class: 'bulwark', phase_type: 'freeze', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '8', name_ko: '페리트야', name_en: 'Peritya', name_cn: null, class: 'sentinel', phase_type: 'burn', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '9', name_ko: '마카로프', name_en: 'Makarov', name_cn: null, class: 'vanguard', phase_type: 'physical', rarity: 'standard', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
  { id: '10', name_ko: '비코르', name_en: 'Vepley', name_cn: null, class: 'sentinel', phase_type: 'hydro', rarity: 'elite', stats: {}, image_url: null, thumbnail_url: null, created_at: '', updated_at: '' },
];

function makeDummyComp(
  id: string,
  title: string,
  author: string,
  chars: number[],
  tags: ContentTag[],
  upvotes: number,
  downvotes: number,
  views: number,
  comments: number,
  hoursAgo: number
): CompositionWithDetails {
  return {
    id,
    title,
    description: null,
    author_user_id: null,
    author_nickname: author,
    author_password_hash: null,
    view_count: views,
    upvote_count: upvotes,
    downvote_count: downvotes,
    patch_version: '1.0.0',
    is_hidden: false,
    created_at: new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString(),
    updated_at: '',
    tags,
    slots: chars.map((ci, i) => ({
      id: `${id}-s${i}`,
      composition_id: id,
      slot_order: i + 1,
      character_id: dummyCharacters[ci].id,
      weapon_id: null,
      role_note: null,
      character: dummyCharacters[ci],
      weapon: null,
    })),
    author_profile: null,
    comment_count: comments,
  };
}

const dummyCompositions: CompositionWithDetails[] = [
  makeDummyComp('c1', '연소 올인 딜 조합', '지휘관A', [3, 0, 7, 2, 5], ['story', 'supply'], 89, 3, 1230, 12, 2),
  makeDummyComp('c2', 'PvP 빙결 CC 조합', '전술가B', [6, 1, 9, 2, 5], ['pvp'], 67, 5, 856, 8, 5),
  makeDummyComp('c3', '길드레이드 산성 특화', '레이더C', [3, 4, 8, 0, 5], ['guild_raid'], 52, 2, 645, 5, 12),
  makeDummyComp('c4', '뉴비 친화 스토리 클리어', '멘토D', [6, 7, 4, 8, 0], ['story'], 124, 1, 2150, 23, 24),
  makeDummyComp('c5', '전도 체인 극딜 조합', '전략가E', [3, 2, 5, 1, 0], ['simulation', 'event'], 45, 4, 780, 7, 72),
  makeDummyComp('c6', '탁류 보급작전 속공 조합', '효율F', [6, 1, 9, 8, 5], ['supply'], 31, 2, 430, 3, 6),
  makeDummyComp('c7', '이벤트 올클리어 만능 조합', '만능G', [3, 0, 2, 9, 5], ['event', 'story'], 38, 1, 520, 4, 18),
  makeDummyComp('c8', '모의작전 고득점 조합', '점수왕H', [6, 7, 1, 2, 0], ['simulation'], 72, 3, 990, 15, 8),
];

const contentTags: ContentTag[] = ['story', 'supply', 'simulation', 'pvp', 'guild_raid', 'event'];
const classes: CharacterClass[] = ['bulwark', 'sentinel', 'vanguard', 'support'];
const phases: PhaseType[] = ['electric', 'hydro', 'corrosion', 'freeze', 'burn', 'physical'];

interface PageProps {
  searchParams: {
    sort?: string;
    tag?: string;
    class?: string;
    phase?: string;
    search?: string;
  };
}

export default async function CompositionsPage({ searchParams }: PageProps) {
  // 실제 구현 시 서버에서 필터된 데이터 가져오기
  // const supabase = createClient();
  // const query = supabase.from('compositions').select(...)

  const currentSort = searchParams.sort || 'popular';
  const currentTag = searchParams.tag;
  const currentClass = searchParams.class;
  const currentPhase = searchParams.phase;

  // 더미 데이터 정렬
  let sortedComps = [...dummyCompositions];
  if (currentSort === 'latest') {
    sortedComps.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } else if (currentSort === 'views') {
    sortedComps.sort((a, b) => b.view_count - a.view_count);
  } else {
    sortedComps.sort((a, b) => b.upvote_count - a.upvote_count);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* 페이지 헤더 */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">조합 목록</h1>
          <p className="text-sm text-zinc-400 mt-1">
            커뮤니티가 공유한 팀 조합을 확인하세요
          </p>
        </div>
        <Link href="/compositions/new">
          <Button>
            <Plus className="w-4 h-4" />
            조합 등록
          </Button>
        </Link>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* 필터 사이드바 (데스크톱) */}
        <aside className="hidden lg:block w-64 shrink-0">
          <Card className="p-4 sticky top-24 space-y-6">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-200 mb-3">
                <Filter className="w-4 h-4" />
                필터
              </h3>
            </div>

            {/* 검색 */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-400">검색</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="조합 이름, 캐릭터..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-700 bg-zinc-800
                             text-sm text-zinc-100 placeholder:text-zinc-500
                             focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                  defaultValue={searchParams.search}
                />
              </div>
            </div>

            {/* 콘텐츠 태그 */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-400">콘텐츠</label>
              <div className="flex flex-wrap gap-1.5">
                {contentTags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/compositions?${new URLSearchParams({
                      ...(currentSort !== 'popular' ? { sort: currentSort } : {}),
                      ...(currentTag === tag ? {} : { tag }),
                    }).toString()}`}
                  >
                    <span
                      className={cn(
                        'tag-badge cursor-pointer transition-opacity',
                        currentTag === tag
                          ? 'opacity-100'
                          : 'opacity-60 hover:opacity-100'
                      )}
                    >
                      <ContentTagBadge tag={tag} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* 클래스 필터 */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-400">클래스</label>
              <div className="flex flex-wrap gap-1.5">
                {classes.map((cls) => (
                  <Link
                    key={cls}
                    href={`/compositions?${new URLSearchParams({
                      ...(currentSort !== 'popular' ? { sort: currentSort } : {}),
                      ...(currentClass === cls ? {} : { class: cls }),
                    }).toString()}`}
                  >
                    <span
                      className={cn(
                        'cursor-pointer transition-opacity',
                        currentClass === cls
                          ? 'opacity-100'
                          : 'opacity-60 hover:opacity-100'
                      )}
                    >
                      <ClassBadge charClass={cls} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* 속성 필터 */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-400">속성</label>
              <div className="flex flex-wrap gap-1.5">
                {phases.map((phase) => (
                  <Link
                    key={phase}
                    href={`/compositions?${new URLSearchParams({
                      ...(currentSort !== 'popular' ? { sort: currentSort } : {}),
                      ...(currentPhase === phase ? {} : { phase }),
                    }).toString()}`}
                  >
                    <span
                      className={cn(
                        'cursor-pointer transition-opacity',
                        currentPhase === phase
                          ? 'opacity-100'
                          : 'opacity-60 hover:opacity-100'
                      )}
                    >
                      <PhaseBadge phase={phase} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* 필터 초기화 */}
            <Link href="/compositions">
              <Button variant="ghost" size="sm" className="w-full">
                필터 초기화
              </Button>
            </Link>
          </Card>
        </aside>

        {/* 메인 콘텐츠 */}
        <div className="flex-1 space-y-4">
          {/* 정렬 + 모바일 필터 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {/* 모바일 필터 버튼 */}
              <button
                type="button"
                className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-lg border border-zinc-700
                           bg-zinc-800 text-sm text-zinc-300 hover:bg-zinc-700 transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
                필터
              </button>
            </div>

            {/* 정렬 */}
            <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1">
              {[
                { value: 'popular', label: '추천순' },
                { value: 'latest', label: '최신순' },
                { value: 'views', label: '조회순' },
              ].map((sortOption) => (
                <Link
                  key={sortOption.value}
                  href={`/compositions?sort=${sortOption.value}${currentTag ? `&tag=${currentTag}` : ''}${currentClass ? `&class=${currentClass}` : ''}${currentPhase ? `&phase=${currentPhase}` : ''}`}
                >
                  <span
                    className={cn(
                      'px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer',
                      currentSort === sortOption.value
                        ? 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {sortOption.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* 활성 필터 표시 */}
          {(currentTag || currentClass || currentPhase) && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-zinc-500">활성 필터:</span>
              {currentTag && <ContentTagBadge tag={currentTag as ContentTag} />}
              {currentClass && <ClassBadge charClass={currentClass as CharacterClass} />}
              {currentPhase && <PhaseBadge phase={currentPhase as PhaseType} />}
            </div>
          )}

          {/* 조합 카드 그리드 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedComps.map((comp) => (
              <CompositionCard key={comp.id} composition={comp} />
            ))}
          </div>

          {/* 더 보기 / 페이지네이션 */}
          {sortedComps.length >= 8 && (
            <div className="flex justify-center pt-4">
              <Button variant="secondary">
                더 불러오기
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
