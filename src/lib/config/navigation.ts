/**
 * ============================================================================
 * [셸 내비게이션 고정 경로 단일 원천 (src/lib/config/navigation.ts)]
 * ============================================================================
 * - 레이아웃 헤더·프로필 드롭다운·모바일 하단 퀵바·우측 동적 폼 사이드바에
 *   흩어져 있던 정적 `/v1/...` 경로를 한 곳에서 관리합니다.
 */
export const SHELL_ROUTES = {
	home: '/v1',
	admin: '/v1/admin',
	profile: '/v1/pages/profile',
	camera: '/v1/pages/camera',
	schedule: '/v1/pages/schedule',
	miniapps: '/v1/pages/miniapps'
} as const;

export function getMiniappsTabRoute(tab: string): string {
	return `${SHELL_ROUTES.miniapps}?tab=${encodeURIComponent(tab)}`;
}
