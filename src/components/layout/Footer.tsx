import Link from 'next/link';
import { Crosshair } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-zinc-800 bg-zinc-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* 브랜드 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-amber-500" />
              <span className="text-lg font-bold gradient-text">GF2 Comps</span>
            </div>
            <p className="text-sm text-zinc-500 leading-relaxed">
              소녀전선2: 망명 캐릭터 조합 공유 커뮤니티.
              <br />
              최적의 팀 편성을 찾아보세요.
            </p>
          </div>

          {/* 링크 */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-300">바로가기</h3>
            <nav className="flex flex-col gap-2">
              <Link
                href="/compositions"
                className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                조합 목록
              </Link>
              <Link
                href="/tierlist"
                className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                티어리스트
              </Link>
              <Link
                href="/characters"
                className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                캐릭터
              </Link>
              <Link
                href="/compositions/new"
                className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                조합 등록
              </Link>
            </nav>
          </div>

          {/* 정보 */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-300">정보</h3>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-zinc-500">
                본 사이트는 팬 메이드 프로젝트입니다.
              </span>
              <span className="text-sm text-zinc-500">
                Girls&apos; Frontline 2: Exilium 및 관련 저작권은
                MICA Team / Sunborn에 귀속됩니다.
              </span>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-zinc-800">
          <p className="text-center text-xs text-zinc-600">
            &copy; {new Date().getFullYear()} GF2 Comps. 팬 메이드 프로젝트.
          </p>
        </div>
      </div>
    </footer>
  );
}
