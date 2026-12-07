import { error, isHttpError, isRedirect, redirect } from '@sveltejs/kit';
import { formatApiError } from '$lib/utils/error';
import type { PageServerLoad } from './$types';

/**
 * @file (app)/v1/custom/page/[slug]/+page.server.ts
 * @description [CUSTOM 앱] DB CMS 페이지 개별 본문 SSR 로더 (AppRegistry 'page' 4단계 권한 연동)
 */
export const load: PageServerLoad = async ({ fetch, params, locals, url }) => {
	const { slug } = params;
	const isEditRequest = url.searchParams.get('edit') === 'true';
	const isRoot = Number(locals.user?.rank_level ?? 0) >= 9;

	let canEditPage = isRoot;
	if (locals.user && !isRoot) {
		try {
			const accessRes = await fetch('/api/v1/admin/access?path=%2Fv1%2Fadmin%2Fpage');
			if (accessRes.ok) {
				const accessData = await accessRes.json();
				canEditPage = Boolean(accessData?.can_access_path);
			}
		} catch {
			canEditPage = false;
		}
	}

	// 🛡️ 편집 모드(?edit=true)는 로그인 + AppRegistry('page') 4단계 권한 충족자만 진입 허용
	if (isEditRequest) {
		if (!locals.user) {
			throw redirect(302, `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
		}
		if (!canEditPage) {
			throw error(403, '페이지 편집 권한이 없습니다.');
		}
	}

	try {
		const detailUrl = isEditRequest
			? `/api/v1/page/detail/${slug}?count_view=false`
			: `/api/v1/page/detail/${slug}`;
		const res = await fetch(detailUrl);
		if (res.status === 307 && !isEditRequest) {
			const err = await res.json().catch(() => ({}));
			const target = err?.detail?.redirect;
			if (typeof target === 'string' && target.trim()) {
				throw redirect(307, target.trim());
			}
		}
		if (!res.ok) {
			const err = await res.json().catch(() => ({}));
			throw error(res.status, formatApiError(err, '페이지를 불러오지 못했습니다.'));
		}
		const pageData = await res.json();
		return { pageData, canEditPage };
	} catch (e) {
		if (isHttpError(e) || isRedirect(e)) throw e;
		throw error(500, formatApiError(e, '페이지 조회 중 서버 오류가 발생했습니다.'));
	}
};
