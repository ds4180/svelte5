/**
 * ============================================================================
 * [페이지(Page) 엔진 전용 API 모듈 (src/lib/api/page.ts)]
 * ============================================================================
 * 💡 역할:
 * 동적/정적 페이지(PageEngine) 조회 및 관리자 CRUD를 위한 Type-Safe 통신 함수를 제공합니다.
 */

import { fastApi, type FastApiOptions } from './index';

export interface PageFooterSnippet {
	id: number;
	slug: string;
	title: string;
	content?: string | null;
	updated_at?: string | null;
}

export interface PageItem {
	id: number;
	slug: string;
	title: string;
	content?: string;
	content_json?: any;
	status?: 'PUBLISHED' | 'DRAFT' | string;
	is_active?: boolean;
	min_rank?: number;
	redirect_url?: string | null;
	options?: Record<string, any>;
	footer_page?: PageFooterSnippet | null;
	published_at?: string | null;
	expired_at?: string | null;
	view_count?: number;
	created_at?: string;
	updated_at?: string;
	[key: string]: any;
}

export interface PageUpsertPayload {
	id?: number | null;
	slug: string;
	title: string;
	content?: string;
	content_json?: any;
	status?: string;
	is_active?: boolean;
	min_rank?: number;
	redirect_url?: string | null;
	options?: Record<string, any>;
	published_at?: string | null;
	expired_at?: string | null;
	[key: string]: any;
}

/**
 * 1. [Public] 슬러그로 특정 페이지 상세 정보 조회
 */
export const getPageDetail = <T = PageItem>(slug: string) =>
	fastApi<T>('GET', `/api/v1/page/detail/${encodeURIComponent(slug)}`);

/**
 * 2. [Public] 현재 활성화된 모든 공개 페이지 목록 조회 (사이드바 등)
 */
export const getPublicPages = <T = PageItem[]>() =>
	fastApi<T>('GET', '/api/v1/page/public/list');

/**
 * 3. [Admin] 전체 페이지 목록 조회 (비활성/예약 포함)
 */
export const adminGetPages = <T = PageItem[]>(options?: FastApiOptions) =>
	fastApi<T>('GET', '/api/v1/page/admin/list', {}, options);

/**
 * 4. [Admin] 새 페이지 생성
 */
export const adminCreatePage = <T = PageItem>(pageData: PageUpsertPayload) =>
	fastApi<T>('POST', '/api/v1/page/admin/create', pageData);

/**
 * 5. [Admin] 페이지 정보 수정
 */
export const adminUpdatePage = <T = PageItem>(pageData: PageUpsertPayload) =>
	fastApi<T>('PUT', '/api/v1/page/admin/update', pageData);

/**
 * 6. [Admin] 페이지 삭제
 */
export const adminDeletePage = <T = { success?: boolean; message?: string }>(pageId: number | string) =>
	fastApi<T>('DELETE', `/api/v1/page/admin/delete/${pageId}`);

export interface PageRevisionItem {
	id: number;
	reason: string;
	title: string;
	status: string;
	editor_name: string;
	content_length: number;
	content_preview: string;
	content: string;
	created_at: string | null;
}

/**
 * 7. [Admin] 페이지 수정 이력(버전 스냅샷) 목록 조회
 */
export const adminGetPageRevisions = (pageId: number | string, limit = 20) =>
	fastApi<{ page_id: number; slug: string; revisions: PageRevisionItem[] }>(
		'GET',
		`/api/v1/page/admin/${pageId}/revisions`,
		{ limit }
	);

/**
 * 8. [Admin] 특정 리비전으로 페이지 1클릭 롤백
 */
export const adminRestorePageRevision = <T = PageItem>(pageId: number | string, revId: number | string) =>
	fastApi<T>('POST', `/api/v1/page/admin/${pageId}/revisions/${revId}/restore`, {}, { offline: false });

/**
 * 9. [Admin] 기존 페이지 DRAFT 복제
 */
export const adminDuplicatePage = <T = PageItem>(pageId: number | string) =>
	fastApi<T>('POST', `/api/v1/page/admin/${pageId}/duplicate`, {}, { offline: false });

/**
 * 10. [Admin] 특정 페이지(slug) 열람자 이력 조회
 */
export const adminGetPageViewers = (slug: string, limit = 100) =>
	fastApi<{
		slug: string;
		total_views?: number;
		unique_viewers?: number;
		viewers?: Array<{
			user_id?: number;
			username?: string;
			real_name?: string;
			viewed_at?: string;
			created_at?: string;
		}>;
	}>('GET', `/api/v1/page/admin/viewers/${encodeURIComponent(slug)}`, { limit });
