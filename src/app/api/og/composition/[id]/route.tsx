/**
 * OG 이미지 동적 생성 API
 * GET /api/og/composition/[id] — 조합 공유용 OG 이미지
 * 1200x630px, 5명 캐릭터 초상화 + 조합 이름 + 투표수
 */

import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isValidUUID } from '@/lib/utils/validation';

export const runtime = 'edge';

// 캐싱 설정 (1시간)
export const revalidate = 3600;

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const compositionId = params.id;

    if (!isValidUUID(compositionId)) {
      return new Response('잘못된 조합 ID', { status: 400 });
    }

    const supabase = createClient();

    // 조합 데이터 조회
    const { data: composition, error } = await supabase
      .from('compositions')
      .select(`
        id,
        title,
        upvote_count,
        downvote_count,
        view_count,
        composition_slots (
          slot_order,
          characters (
            name_ko,
            class,
            phase_type,
            rarity,
            thumbnail_url
          )
        ),
        composition_tags (
          tag
        )
      `)
      .eq('id', compositionId)
      .eq('is_hidden', false)
      .single();

    if (error || !composition) {
      return new Response('조합을 찾을 수 없습니다', { status: 404 });
    }

    // 슬롯을 순서대로 정렬
    const slots = (composition.composition_slots || [])
      .sort((a: { slot_order: number }, b: { slot_order: number }) => a.slot_order - b.slot_order);

    // 태그 텍스트
    const tagLabels: Record<string, string> = {
      story: '스토리',
      supply: '보급작전',
      simulation: '모의작전',
      pvp: 'PvP',
      guild_raid: '길드 레이드',
      event: '이벤트',
    };

    const tags = (composition.composition_tags || [])
      .map((t: { tag: string }) => tagLabels[t.tag] || t.tag)
      .join(', ');

    // 클래스 색상 매핑
    const classColors: Record<string, string> = {
      bulwark: '#4A90D9',     // 파란색 (탱커)
      sentinel: '#E74C3C',    // 빨간색 (딜러)
      vanguard: '#F39C12',    // 주황색 (선봉)
      support: '#27AE60',     // 초록색 (지원)
    };

    // 레어리티 배경 색상
    const rarityColors: Record<string, string> = {
      elite: '#FFD700',       // 금색 (SSR)
      standard: '#C0C0C0',    // 은색 (SR)
    };

    // 위상 속성 색상
    const phaseColors: Record<string, string> = {
      electric: '#FFE44D',
      hydro: '#4D9EFF',
      corrosion: '#9B59B6',
      freeze: '#74B9FF',
      burn: '#FF6B6B',
      physical: '#95A5A6',
    };

    return new ImageResponse(
      (
        <div
          style={{
            width: '1200px',
            height: '630px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#1a1b2e',
            fontFamily: 'sans-serif',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* 배경 그라디언트 효과 */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'radial-gradient(ellipse at 50% 0%, rgba(99, 102, 241, 0.15) 0%, transparent 70%)',
              display: 'flex',
            }}
          />

          {/* 상단: 로고 + 태그 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '1100px',
              marginBottom: '20px',
            }}
          >
            <div
              style={{
                fontSize: '24px',
                fontWeight: 'bold',
                color: '#8B5CF6',
                display: 'flex',
              }}
            >
              GF2 Comps
            </div>
            <div
              style={{
                fontSize: '18px',
                color: '#94A3B8',
                display: 'flex',
              }}
            >
              {tags}
            </div>
          </div>

          {/* 조합 제목 */}
          <div
            style={{
              fontSize: '40px',
              fontWeight: 'bold',
              color: '#FFFFFF',
              textAlign: 'center',
              maxWidth: '1000px',
              marginBottom: '40px',
              display: 'flex',
              lineClamp: 2,
            }}
          >
            {composition.title}
          </div>

          {/* 캐릭터 카드들 */}
          <div
            style={{
              display: 'flex',
              gap: '24px',
              marginBottom: '40px',
            }}
          >
            {slots.map((slot: {
              slot_order: number;
              characters: {
                name_ko: string;
                class: string;
                phase_type: string;
                rarity: string;
                thumbnail_url: string | null;
              };
            }) => {
              const char = slot.characters;
              const borderColor = classColors[char.class] || '#6366F1';
              const rarityBg = rarityColors[char.rarity] || '#6366F1';
              const phaseBg = phaseColors[char.phase_type] || '#6366F1';

              return (
                <div
                  key={slot.slot_order}
                  style={{
                    width: '180px',
                    height: '240px',
                    borderRadius: '16px',
                    border: `3px solid ${borderColor}`,
                    backgroundColor: '#2D2E45',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {/* 레어리티 인디케이터 */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: rarityBg,
                      display: 'flex',
                    }}
                  />

                  {/* 속성 인디케이터 */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      backgroundColor: phaseBg,
                      display: 'flex',
                    }}
                  />

                  {/* 캐릭터 이미지 (없으면 이니셜 표시) */}
                  {char.thumbnail_url ? (
                    <img
                      src={char.thumbnail_url}
                      width={120}
                      height={120}
                      style={{
                        borderRadius: '50%',
                        objectFit: 'cover',
                        marginBottom: '12px',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '120px',
                        height: '120px',
                        borderRadius: '50%',
                        backgroundColor: borderColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '12px',
                        fontSize: '36px',
                        fontWeight: 'bold',
                        color: '#FFFFFF',
                      }}
                    >
                      {char.name_ko.charAt(0)}
                    </div>
                  )}

                  {/* 캐릭터 이름 */}
                  <div
                    style={{
                      fontSize: '16px',
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      textAlign: 'center',
                      display: 'flex',
                      maxWidth: '160px',
                    }}
                  >
                    {char.name_ko}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 하단: 투표수, 조회수 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '40px',
              color: '#94A3B8',
              fontSize: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#22C55E' }}>▲</span>
              <span>{composition.upvote_count}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#EF4444' }}>▼</span>
              <span>{composition.downvote_count}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>👁</span>
              <span>{composition.view_count}</span>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (err) {
    console.error('OG 이미지 생성 오류:', err);
    return new Response('이미지 생성 실패', { status: 500 });
  }
}
