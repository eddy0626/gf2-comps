import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: 'GF2 Comps - 소녀전선2 조합 공유 커뮤니티',
  description:
    '소녀전선2: 망명 캐릭터 조합을 공유하고, 커뮤니티 투표로 최적의 팀 편성을 찾아보세요. 스토리, PvP, 길드 레이드 등 콘텐츠별 추천 조합과 캐릭터 티어리스트를 제공합니다.',
  keywords: [
    '소녀전선2',
    '망명',
    'Girls Frontline 2',
    'Exilium',
    '조합',
    '팀 편성',
    '티어리스트',
    '캐릭터 빌드',
  ],
  openGraph: {
    title: 'GF2 Comps - 소녀전선2 조합 공유 커뮤니티',
    description:
      '소녀전선2: 망명 최고의 팀 조합을 찾아보세요.',
    type: 'website',
    locale: 'ko_KR',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col custom-scrollbar">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
