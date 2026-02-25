/**
 * 요청에서 클라이언트 IP 주소 추출 유틸리티
 * Vercel / Cloudflare / nginx 등 다양한 프록시 환경 지원
 */

import { headers } from 'next/headers';

/**
 * Next.js 서버 컴포넌트/라우트 핸들러에서 IP 추출
 * 우선순위: x-forwarded-for > x-real-ip > cf-connecting-ip > 기본값
 */
export function getClientIp(): string {
  const headersList = headers();

  // Vercel 배포 시 x-forwarded-for 헤더 사용
  const forwardedFor = headersList.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for는 쉼표로 구분된 IP 목록, 첫 번째가 원래 클라이언트
    const firstIp = forwardedFor.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  // nginx 프록시 등에서 사용
  const realIp = headersList.get('x-real-ip');
  if (realIp) return realIp.trim();

  // Cloudflare 사용 시
  const cfIp = headersList.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  // Vercel 전용 헤더
  const vercelIp = headersList.get('x-vercel-forwarded-for');
  if (vercelIp) {
    const firstIp = vercelIp.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  // IP를 알 수 없는 경우 (로컬 개발 등)
  return '127.0.0.1';
}

/**
 * Request 객체에서 직접 IP 추출 (Route Handler에서 사용)
 */
export function getClientIpFromRequest(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  const vercelIp = request.headers.get('x-vercel-forwarded-for');
  if (vercelIp) {
    const firstIp = vercelIp.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  return '127.0.0.1';
}
