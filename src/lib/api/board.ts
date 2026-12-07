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

export const markRecentPostsRead = (
	slug: string,
	params: { date_from?: string; date_to?: string } = {}
) =>
	fastApi<{ marked_count: number }>(
		'POST',
		`/api/v1/board/mark-read-recent/${encodeURIComponent(slug)}`,
		params,
		{ offline: false, silent: true }
	);

export interface UnreadBoardCount {
	slug: string;
	name: string;
	count: number;
}

export interface UnreadPostItem {
	id: number;
	board_id: number;
	board_slug: string;
	board_name: string;
	board_seq?: number | null;
	title: string;
	content?: string;
	summary_line?: string;
	category?: string;
	require_read_receipt?: boolean;
	is_pinned?: boolean;
	user_name?: string;
	view_count?: number;
	create_date: string;
}

export interface AllUnreadPostsResponse {
	total: number;
	all_total: number;
	board_counts: UnreadBoardCount[];
	items: UnreadPostItem[];
}

export const getAllUnreadPosts = (params: {
	board_slug?: string;
	date_from?: string;
	date_to?: string;
	keyword?: string;
	sort?: 'latest' | 'oldest';
	page?: number;
	size?: number;
} = {}) => fastApi<AllUnreadPostsResponse>('GET', '/api/v1/board/unread/all', params);

export const markAllUnreadPostsRead = (params: {
	board_slug?: string;
	date_from?: string;
	date_to?: string;
} = {}) =>
	fastApi<{ marked_count: number }>(
		'POST',
		'/api/v1/board/unread/mark-read',
		params,
		{ offline: false, silent: true }
	);

export const markSinglePostRead = (postId: number | string) =>
	fastApi<any>('POST', `/api/v1/read-receipt/${postId}`, {}, { offline: false, silent: true });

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

export interface PostRevisionItem {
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

export const getPostRevisions = (postId: number | string, limit = 20) =>
	fastApi<{ post_id: number; revisions: PostRevisionItem[] }>(
		'GET',
		`/api/v1/board/post/${postId}/revisions`,
		{ limit }
	);

export const restorePostRevision = <T = any>(postId: number | string, revId: number | string) =>
	fastApi<T>('POST', `/api/v1/board/post/${postId}/revisions/${revId}/restore`, {}, { offline: false, silent: true });

export const duplicatePost = <T = any>(postId: number | string) =>
	fastApi<T>('POST', `/api/v1/board/post/${postId}/duplicate`, {}, { offline: false, silent: true });

export const getPostAttachmentsZipUrl = (postId: number | string) =>
	`/api/v1/board/post/${postId}/attachments/zip`;

export const updatePostCommentMeta = (
	postId: number | string,
	payload: { pinned_comment_id?: number | null; accepted_comment_id?: number | null }
) => fastApi<{ pinned_comment_id: number | null; accepted_comment_id: number | null }>(
	'POST',
	`/api/v1/board/post/${postId}/comment-meta`,
	payload,
	{ offline: false, silent: true }
);

export interface PostTrackerState {
	status: 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'HOLD' | string;
	assignee: string;
	due_date: string;
	memo: string;
	updated_by: string;
	updated_at: string | null;
}

export const getPostTracker = (postId: number | string) =>
	fastApi<PostTrackerState>('GET', `/api/v1/board/post/${postId}/tracker`, undefined, { silent: true });

export const upsertPostTracker = (postId: number | string, payload: Partial<PostTrackerState>) =>
	fastApi<PostTrackerState>('POST', `/api/v1/board/post/${postId}/tracker`, payload, { offline: false, silent: true });

export interface RelatedLinkItem {
	title: string;
	url: string;
	note: string;
}

export const getPostRelatedLinks = (postId: number | string) =>
	fastApi<{ links: RelatedLinkItem[] }>('GET', `/api/v1/board/post/${postId}/related-links`, undefined, { silent: true });

export const upsertPostRelatedLinks = (postId: number | string, links: RelatedLinkItem[]) =>
	fastApi<{ links: RelatedLinkItem[] }>('POST', `/api/v1/board/post/${postId}/related-links`, { links }, { offline: false, silent: true });

// 댓글 API 통합 re-export
export { getComments, createComment, updateComment, deleteComment } from './comment';
