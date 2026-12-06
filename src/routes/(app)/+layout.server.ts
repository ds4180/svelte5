import type { MenuItem } from '$lib/runes/nav.svelte';
import type { LayoutServerLoad } from './$types';

/**
 * @file (app)/+layout.server.ts
 * @description 대시보드 사이드바 메뉴 SSR 로더
 *   - 백엔드 `/api/v1/admin/menu/public` 엔드포인트에서 이미 4단계 권한 필터링 및
 *     앱 분류 체계(INSTANCE / CUSTOM / SYSTEM)에 맞춘 슬러그·URL 조립을 완료하여 반환합니다.
 *   - 비로그인(Guest, Rank 0) 상태에서도 기본 페이지(`/`) 및 공개 메뉴(min_read_rank=0)에
 *     정상 진입할 수 있도록 강제 로그인 리다이렉트 없이 `locals.user || null`을 전달합니다.
 */
export const load: LayoutServerLoad = async ({ fetch, locals, url, depends }) => {
	depends('app:menus');
	let menus: MenuItem[] = [];
	const isRoot = Number(locals.user?.rank_level ?? 0) >= 9;
	let canAccessAdmin = isRoot;

	// 루트('/') 경로는 (app)/+page.server.ts 에서 즉시 302 리다이렉트되므로 중복 메뉴 조회 생략
	if (url.pathname === '/') {
		return {
			menus,
			user: locals.user || null,
			canAccessAdmin
		};
	}

	try {
		// 1. 백엔드 공개 메뉴 트리 조회 (+ 비-root 로그인 사용자는 DB 기반 /v1/admin 진입 권한 병렬 확인)
		const needsAdminAccessCheck = Boolean(locals.user) && !isRoot;
		const [menuRes, adminAccessRes] = await Promise.all([
			fetch('/api/v1/admin/menu/public'),
			needsAdminAccessCheck ? fetch('/api/v1/admin/access').catch(() => null) : Promise.resolve(null)
		]);

		if (menuRes.ok) {
			menus = await menuRes.json();
		} else {
			console.error(`❌ [Layout SSR] Menu API Error: status ${menuRes.status}`);
		}

		if (adminAccessRes?.ok) {
			const accessData = await adminAccessRes.json();
			canAccessAdmin = Boolean(accessData?.can_access_admin);
		}
	} catch (err) {
		console.error('❌ [Layout SSR] Backend Fatal Error:', err instanceof Error ? err.message : String(err));
	}

	return {
		menus,
		user: locals.user || null,
		canAccessAdmin
	};
};
