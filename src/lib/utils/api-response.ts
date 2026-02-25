/**
 * API 응답 유틸리티
 * 표준화된 응답 형식 제공
 */

import { NextResponse } from 'next/server';

// ============================================================================
// 타입 정의
// ============================================================================

interface ApiSuccessResponse<T> {
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
  };
}

interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

// ============================================================================
// 성공 응답
// ============================================================================

export function successResponse<T>(
  data: T,
  status: number = 200,
  meta?: { total: number; page: number; limit: number }
): NextResponse<ApiSuccessResponse<T>> {
  const body: ApiSuccessResponse<T> = { data };
  if (meta) {
    body.meta = meta;
  }
  return NextResponse.json(body, { status });
}

// ============================================================================
// 에러 응답
// ============================================================================

export function errorResponse(
  code: string,
  message: string,
  status: number = 400
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    { error: { code, message } },
    { status }
  );
}

// ============================================================================
// 자주 사용하는 에러 응답 헬퍼
// ============================================================================

export function badRequest(message: string) {
  return errorResponse('BAD_REQUEST', message, 400);
}

export function unauthorized(message: string = '인증이 필요합니다.') {
  return errorResponse('UNAUTHORIZED', message, 401);
}

export function forbidden(message: string = '권한이 없습니다.') {
  return errorResponse('FORBIDDEN', message, 403);
}

export function notFound(message: string = '리소스를 찾을 수 없습니다.') {
  return errorResponse('NOT_FOUND', message, 404);
}

export function rateLimited(message: string = '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.') {
  return errorResponse('RATE_LIMITED', message, 429);
}

export function serverError(message: string = '서버 오류가 발생했습니다.') {
  return errorResponse('INTERNAL_SERVER_ERROR', message, 500);
}
