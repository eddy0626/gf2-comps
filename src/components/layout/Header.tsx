'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X, Crosshair, LogIn, User } from 'lucide-react';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/compositions', label: '조합' },
  { href: '/tierlist', label: '티어리스트' },
  { href: '/characters', label: '캐릭터' },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* 로고 */}
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0"
          >
            <Crosshair className="w-7 h-7 text-amber-500" />
            <span className="text-xl font-bold gradient-text">
              GF2 Comps
            </span>
          </Link>

          {/* 데스크톱 네비게이션 */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-300
                           hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* 오른쪽 액션 영역 */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/compositions/new"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-amber-500
                         text-zinc-950 hover:bg-amber-400 transition-colors"
            >
              조합 등록
            </Link>
            <Link
              href="/login"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                         text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              로그인
            </Link>
          </div>

          {/* 모바일 메뉴 버튼 */}
          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-zinc-400 hover:text-zinc-200
                       hover:bg-zinc-800 transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* 모바일 메뉴 */}
      <div
        className={cn(
          'md:hidden overflow-hidden transition-all duration-300 ease-in-out',
          mobileMenuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        )}
      >
        <div className="px-4 pb-4 space-y-1 border-t border-zinc-800">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="block px-4 py-3 rounded-lg text-sm font-medium text-zinc-300
                         hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-zinc-800 space-y-1">
            <Link
              href="/compositions/new"
              className="block px-4 py-3 rounded-lg text-sm font-medium bg-amber-500/10
                         text-amber-500 hover:bg-amber-500/20 transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              조합 등록
            </Link>
            <Link
              href="/login"
              className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium
                         text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              <User className="w-4 h-4" />
              로그인
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
