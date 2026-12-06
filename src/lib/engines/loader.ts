/**
 * ============================================================================
 * [서비스 앱 엔진 지연 로더 매니페스트 (src/lib/engines/loader.ts)]
 * ============================================================================
 * - ServiceBundleRenderer가 모든 16종 엔진을 단일 청크로 정적 번들링하는 문제를 해소하고,
 *   게시판에 실제 바인딩된 서비스 엔진만 동적 import()로 지연 로드합니다.
 * - 관리자 UI(/v1/admin/services)의 플러그인 드롭다운도 이 매니페스트를 SSOT로 참조합니다.
 */

export type ServiceEngineLoader = () => Promise<{ default: any }>;

export const SERVICE_ENGINE_LOADERS: Record<string, ServiceEngineLoader> = {
	CommentEngine: () => import('$lib/engines/CommentEngine.svelte'),
	CommentFileUploadEngine: () => import('$lib/engines/CommentFileUploadEngine.svelte'),
	coment_ext_fileupload: () => import('$lib/engines/CommentFileUploadEngine.svelte'),
	UploadEngine: () => import('$lib/engines/UploadEngine.svelte'),
	ReactionEngine: () => import('$lib/engines/ReactionEngine.svelte'),
	ReadReceiptEngine: () => import('$lib/engines/ReadReceiptEngine.svelte'),
	SurveyServiceEngine: () => import('$lib/engines/SurveyServiceEngine.svelte'),
	SignatureEngine: () => import('$lib/engines/SignatureEngine.svelte'),
	AttendanceEngine: () => import('$lib/engines/AttendanceEngine.svelte'),
	VoteEngine: () => import('$lib/engines/VoteEngine.svelte'),
	ApprovalEngine: () => import('$lib/engines/ApprovalEngine.svelte'),
	RatingEngine: () => import('$lib/engines/RatingEngine.svelte'),
	ChecklistServiceEngine: () => import('$lib/engines/ChecklistServiceEngine.svelte'),
	BookmarkEngine: () => import('$lib/engines/BookmarkEngine.svelte'),
	SubscribeEngine: () => import('$lib/engines/SubscribeEngine.svelte'),
	ShareEngine: () => import('$lib/engines/ShareEngine.svelte'),
	ReportEngine: () => import('$lib/engines/ReportEngine.svelte'),
	StatusTrackerEngine: () => import('$lib/engines/StatusTrackerEngine.svelte'),
	RelatedLinksEngine: () => import('$lib/engines/RelatedLinksEngine.svelte')
};

/** 관리자 UI 선택용 공식 서비스 엔진 목록 (레거시 별칭 제외) */
export const AVAILABLE_SERVICE_PLUGINS: string[] = Object.keys(SERVICE_ENGINE_LOADERS)
	.filter((name) => name !== 'coment_ext_fileupload')
	.sort();

const resolvedEngineCache = new Map<string, any>();

export function hasServiceEngine(name: string | null | undefined): boolean {
	return Boolean(name && SERVICE_ENGINE_LOADERS[name]);
}

export async function loadServiceEngine(name: string): Promise<any | null> {
	if (resolvedEngineCache.has(name)) {
		return resolvedEngineCache.get(name);
	}
	const loader = SERVICE_ENGINE_LOADERS[name];
	if (!loader) return null;
	const mod = await loader();
	const comp = mod?.default ?? null;
	if (comp) {
		resolvedEngineCache.set(name, comp);
	}
	return comp;
}
