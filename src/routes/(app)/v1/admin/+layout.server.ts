import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

/**
 * ============================================================================
 * [관리자 영역 SSR 라우트 가드 (+layout.server.ts)]
 * ============================================================================
 *
 * 🛡️ DB AppRegistry 단일 진실 원천(SSOT) 기반 동적 인가:
 * - 정적 PATH_TO_APP_ID 매핑 및 하드코딩 랭크(>= 4, >= 8)를 모두 제거하고
 *   백엔드 `/api/v1/admin/access?path=...`로 현재 경로 및 하위 경로를 실시간 검증합니다.
 * - root(Lv.9)만 로컬 즉시 통과하며, 나머지는 모두 서버 4단계 권한 판별 결과를 따릅니다.
 */
export const load: LayoutServerLoad = async ({ locals, url, fetch }) => {
	const user = locals.user;

	// 1. [1차 관문] 비로그인 사용자 차단
	if (!user) {
		const redirectUrl = `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`;
		throw redirect(302, redirectUrl);
	}

	const rank = Number(user.rank_level ?? 0);
	const currentPath = url.pathname.replace(/\/$/, '') || '/v1/admin';
	const isDashboard = currentPath === '/v1/admin' || currentPath === '/v1/admin/dashboard';

	// 2. [2차 관문] 시스템 최고 권한자(root: Rank 9)는 모든 관리자 페이지 무조건 통과
	if (rank >= 9) {
		if (currentPath === '/v1/admin/dashboard') {
			throw redirect(302, '/v1/admin');
		}
		return {
			user,
			canManageSystem: true,
			isAdmin: true,
			accessibleAdminApps: ['*']
		};
	}

	// 3. [3차 관문] 백엔드 DB(AppRegistry) 기반 동적 경로·위임 권한 검증 (실제 진입 시도이므로 audit=true)
	try {
		const res = await fetch(
			`/api/v1/admin/access?path=${encodeURIComponent(currentPath)}&audit=true`
		);
		if (res.ok) {
			const access = await res.json();

			if (access?.can_access_path) {
				if (currentPath === '/v1/admin/dashboard') {
					throw redirect(302, '/v1/admin');
				}
				return {
					user,
					currentApp: access.current_app || null,
					canManageSystem: Boolean(access.can_manage_system),
					isAdmin: Boolean(access.can_access_admin),
					accessibleAdminApps: access.accessible_apps || []
				};
			}

			const reason = access?.path_reason || access?.reason || 'insufficient';
			const targetLabel =
				access?.current_app?.title ||
				access?.current_app?.name ||
				access?.target_app_id ||
				currentPath;
			console.warn(
				`🔒 [RouteGuard] ${user.username} (Lv.${rank}) - ${access?.target_app_id || currentPath} 차단 (사유: ${reason})`
			);

			const qs = `access_denied=${encodeURIComponent(reason)}&target=${encodeURIComponent(targetLabel)}`;
			if (isDashboard || !access?.can_access_admin) {
				throw redirect(302, `/?${qs}`);
			}
			throw redirect(302, `/v1/admin?${qs}`);
		}
	} catch (err: any) {
		if (err?.status === 302 || err?.status === 301 || err?.location) {
			throw err;
		}
		console.error(`⚠️ [RouteGuard] 관리자 권한 조회 API 오류:`, err?.message);
	}

	// Fail-Closed: 권한 조회 API 실패 시 비-root 접근 차단
	throw redirect(302, `/?access_denied=insufficient&target=${encodeURIComponent(currentPath)}`);
};
