import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Tailwind 클래스 병합 유틸리티
 * clsx로 조건부 클래스를 처리하고 tailwind-merge로 충돌 해결
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 날짜를 한국어 상대 시간으로 포맷팅
 * 예: "2시간 전", "3일 전", "2024.01.15"
 */
export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (hours < 24) return `${hours}시간 전`;
  if (days < 7) return `${days}일 전`;
  if (days < 30) return `${Math.floor(days / 7)}주 전`;
  if (days < 365) return `${Math.floor(days / 30)}개월 전`;

  return formatDate(dateString);
}

/**
 * 날짜를 한국어 형식으로 포맷팅
 * 예: "2024.01.15"
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

/**
 * 숫자를 축약 형식으로 포맷팅
 * 예: 1234 -> "1.2K", 1234567 -> "1.2M"
 */
export function formatNumber(num: number): string {
  if (num < 1000) return num.toString();
  if (num < 10000) return `${(num / 1000).toFixed(1)}K`;
  if (num < 1000000) return `${Math.floor(num / 1000)}K`;
  return `${(num / 1000000).toFixed(1)}M`;
}

/**
 * 조합 등록 시 비밀번호 검증 (클라이언트 측)
 * 최소 4자 이상
 */
export function validateGuestPassword(password: string): boolean {
  return password.length >= 4;
}

/**
 * 닉네임 유효성 검증
 * 2~20자, 공백 불가
 */
export function validateNickname(nickname: string): boolean {
  return nickname.trim().length >= 2 && nickname.trim().length <= 20;
}

/**
 * 위상 속성 CSS 색상 클래스 반환
 */
export function getPhaseColorClass(phase: string): string {
  const colors: Record<string, string> = {
    electric: 'text-phase-electric',
    hydro: 'text-phase-hydro',
    corrosion: 'text-phase-corrosion',
    freeze: 'text-phase-freeze',
    burn: 'text-phase-burn',
    physical: 'text-phase-physical',
  };
  return colors[phase] || 'text-zinc-400';
}

/**
 * 위상 속성 배경 색상 클래스 반환
 */
export function getPhaseBgClass(phase: string): string {
  const colors: Record<string, string> = {
    electric: 'bg-phase-electric/20',
    hydro: 'bg-phase-hydro/20',
    corrosion: 'bg-phase-corrosion/20',
    freeze: 'bg-phase-freeze/20',
    burn: 'bg-phase-burn/20',
    physical: 'bg-phase-physical/20',
  };
  return colors[phase] || 'bg-zinc-800';
}

/**
 * 클래스 CSS 색상 클래스 반환
 */
export function getClassColorClass(charClass: string): string {
  const colors: Record<string, string> = {
    bulwark: 'text-class-bulwark',
    sentinel: 'text-class-sentinel',
    vanguard: 'text-class-vanguard',
    support: 'text-class-support',
  };
  return colors[charClass] || 'text-zinc-400';
}

/**
 * 레어리티 보더 색상 클래스 반환
 */
export function getRarityBorderClass(rarity: string): string {
  return rarity === 'elite'
    ? 'border-rarity-elite'
    : 'border-rarity-standard';
}

/**
 * 레어리티 링 색상 클래스 반환
 */
export function getRarityRingClass(rarity: string): string {
  return rarity === 'elite'
    ? 'ring-rarity-elite'
    : 'ring-rarity-standard';
}
