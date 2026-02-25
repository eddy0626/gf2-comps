import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // 위상 속성 (Phase Type)
        phase: {
          electric: '#a855f7',   // 전도 = 보라
          hydro: '#3b82f6',      // 탁류 = 파랑
          corrosion: '#22c55e',  // 산성 = 초록
          freeze: '#06b6d4',     // 빙결 = 하늘
          burn: '#ef4444',       // 연소 = 빨강
          physical: '#9ca3af',   // 물리 = 회색
        },
        // 레어리티 (Rarity)
        rarity: {
          elite: '#f59e0b',      // 정예 = 금
          standard: '#a855f7',   // 표준 = 보라
        },
        // 클래스 (Class)
        class: {
          bulwark: '#f97316',    // 방벽 = 주황
          sentinel: '#ef4444',   // 보초 = 빨강
          vanguard: '#22c55e',   // 선봉 = 초록
          support: '#3b82f6',    // 지원 = 파랑
        },
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'Roboto',
          'Helvetica Neue',
          'Segoe UI',
          'Apple SD Gothic Neo',
          'Noto Sans KR',
          'Malgun Gothic',
          'sans-serif',
        ],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'vote-pop': 'votePop 0.3s ease-out',
      },
      keyframes: {
        votePop: {
          '0%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.2)' },
          '100%': { transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
