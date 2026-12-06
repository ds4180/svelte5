/**
 * ============================================================================
 * [게시판(Board) 엔진 전용 API 모듈 (src/lib/api/board.ts)]
 * ============================================================================
 * 💡 역할:
 * 범용 게시판(BoardEngine)의 게시글 목록/상세/생성/수정/삭제 및 댓글 API를 제공합니다.
 */

import { fastApi } from './index';

export interface BoardPostQueryParams {
	page?: number;
	size?: number;
	keyword?: string;
	[key: string]: any;
}

export const getBoardPosts = <T = any>(slug: string, params: BoardPostQueryParams = {}) =>
	fastApi<T>('GET', `/api/v1/board/list/${slug}`, params);

export const getBoardConfig = <T = any>(slug: string) =>
	fastApi<T>('GET', `/api/v1/board/list/${slug}`, { page: 0, size: 1 });

export const getPostDetail = <T = any>(postId: number | string) =>
	fastApi<T>('GET', `/api/v1/board/post/${postId}`);

export const createPost = <T = any>(slug: string, data: Record<string, any>) =>
	fastApi<T>('POST', `/api/v1/board/create/${slug}`, data, { silent: true });

export const updatePost = <T = any>(postId: number | string, data: Record<string, any>) =>
	fastApi<T>('PUT', `/api/v1/board/update/${postId}`, data, { silent: true });

export const deletePost = <T = any>(postId: number | string) =>
	fastApi<T>('DELETE', `/api/v1/board/delete/${postId}`, undefined, { silent: true });

export const bulkOperatePosts = <T = any>(
	slug: string,
	payload: { action: 'delete' | 'pin' | 'unpin' | 'move'; post_ids: number[]; target_board_slug?: string }
) => fastApi<T>('POST', `/api/v1/board/bulk/${slug}`, payload, { offline: false, silent: true });

export const getBoardExportCsvUrl = (
	slug: string,
	params: { keyword?: string; category?: string } = {}
) => {
	const qs = new URLSearchParams();
	if (params.keyword?.trim()) qs.set('keyword', params.keyword.trim());
	if (params.category && params.category !== '전체') qs.set('category', params.category);
	const q = qs.toString();
	return `/api/v1/board/export/${encodeURIComponent(slug)}${q ? `?${q}` : ''}`;
};

export const getSimpleBoardList = () =>
	fastApi<Array<{ id: number; slug: string; name: string }>>('GET', '/api/v1/admin/boards/list');

// 댓글 API 통합 re-export
export { getComments, createComment, updateComment, deleteComment } from './comment';
