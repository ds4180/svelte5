/**
 * ============================================================================
 * [CMS 페이지 위젯 공용 API 클라이언트 및 키/슬러그 헬퍼 (src/lib/api/pageWidget.ts)]
 * ============================================================================
 * - 모든 인터랙티브 페이지 위젯이 통합 원장(/api/v1/page/*)을 호출할 때 사용하는 단일 클라이언트(SSOT)
 * - 현재 페이지 경로(/v1/custom/page/{slug})에서 page_slug를 자동 추출해 백엔드 권한 검증(can_access_page)에 전달합니다.
 */

import { fastApi } from '$lib/api';

/**
 * 현재 URL이 CMS 페이지(/v1/custom/page/<slug>)인 경우 슬러그를 추출합니다.
 */
export function extractCurrentPageSlug(): string | undefined {
	if (typeof window === 'undefined') return undefined;
	const match = window.location.pathname.match(/^\/v1\/custom\/page\/([^/?#]+)/);
	return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

/**
 * 명시적 data-key가 없을 때 현재 페이지 경로 기반으로 충돌 없는 고유 키를 생성합니다.
 */
export function derivePageWidgetKey(explicitKey: string | undefined, prefix: string): string {
	const cleaned = (explicitKey || '').trim();
	if (cleaned) return cleaned;
	if (typeof window !== 'undefined') {
		const pathKey = window.location.pathname
			.replace(/^\/+|\/+$/g, '')
			.replace(/[^a-zA-Z0-9가-힣_-]+/g, '_');
		if (pathKey) return `${prefix}_${pathKey}`.slice(0, 120);
	}
	return `${prefix}_default`;
}

export function getPageWidgetEntry<T = any>(serviceId: string, entryKey: string) {
	const pageSlug = extractCurrentPageSlug();
	return fastApi<T>(
		'GET',
		`/api/v1/page/widget-entry/${encodeURIComponent(serviceId)}/${encodeURIComponent(entryKey)}`,
		pageSlug ? { page_slug: pageSlug } : {},
		{ offline: false }
	);
}

export function upsertPageWidgetEntry<T = any>(
	serviceId: string,
	entryKey: string,
	body: {
		value_str?: string;
		value_num?: number;
		payload?: Record<string, any>;
		title?: string;
	} = {}
) {
	const page_slug = extractCurrentPageSlug();
	return fastApi<T>(
		'POST',
		`/api/v1/page/widget-entry/${encodeURIComponent(serviceId)}/${encodeURIComponent(entryKey)}`,
		{ ...body, ...(page_slug ? { page_slug } : {}) },
		{ offline: false }
	);
}

export function deletePageWidgetEntry<T = any>(serviceId: string, entryKey: string) {
	const pageSlug = extractCurrentPageSlug();
	const qs = pageSlug ? `?page_slug=${encodeURIComponent(pageSlug)}` : '';
	return fastApi<T>(
		'DELETE',
		`/api/v1/page/widget-entry/${encodeURIComponent(serviceId)}/${encodeURIComponent(entryKey)}${qs}`,
		{},
		{ offline: false }
	);
}

export function getPageConfirmStatus<T = any>(confirmKey: string) {
	const pageSlug = extractCurrentPageSlug();
	return fastApi<T>(
		'GET',
		`/api/v1/page/confirm/${encodeURIComponent(confirmKey)}`,
		pageSlug ? { page_slug: pageSlug } : {},
		{ offline: false }
	);
}

export function submitPageConfirm<T = any>(
	confirmKey: string,
	body: { method: 'button' | 'biometric'; title?: string; device_name?: string }
) {
	const page_slug = extractCurrentPageSlug();
	return fastApi<T>(
		'POST',
		`/api/v1/page/confirm/${encodeURIComponent(confirmKey)}`,
		{ ...body, ...(page_slug ? { page_slug } : {}) },
		{ offline: false }
	);
}

export function getPageConfirmers<T = any>(confirmKey: string) {
	return fastApi<T>(
		'GET',
		`/api/v1/page/admin/confirmers/${encodeURIComponent(confirmKey)}`,
		{},
		{ offline: false }
	);
}

export function getPageApprovalStatus<T = any>(approvalKey: string) {
	const pageSlug = extractCurrentPageSlug();
	return fastApi<T>(
		'GET',
		`/api/v1/page/approval/${encodeURIComponent(approvalKey)}`,
		pageSlug ? { page_slug: pageSlug } : {},
		{ offline: false }
	);
}

export function submitPageApproval<T = any>(
	approvalKey: string,
	body: { status: 'APPROVED' | 'REJECTED' | 'PENDING'; comment?: string; title?: string }
) {
	const page_slug = extractCurrentPageSlug();
	return fastApi<T>(
		'POST',
		`/api/v1/page/approval/${encodeURIComponent(approvalKey)}`,
		{ ...body, ...(page_slug ? { page_slug } : {}) },
		{ offline: false }
	);
}
