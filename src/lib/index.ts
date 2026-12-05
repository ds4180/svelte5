/**
 * ============================================================================
 * [시스템 엔진 레지스트리 (src/lib/index.ts)]
 * ============================================================================
 * 💡 역할:
 * - AppRegistry DB의 main_component 문자열과 실제 Svelte 5 엔진 컴포넌트를 매핑합니다.
 * - 새 엔진 및 서비스(댓글, 파일 업로드 등) 추가 시 이 파일에 등록합니다.
 * - 게시판(BoardEngine)은 도메인 응집(Colocation) 표준에 따라 routes/(app)/v1/app/board 로 이전되었습니다.
 */

export { default as CommentEngine } from '$lib/engines/CommentEngine.svelte';
export { default as CommentFileUploadEngine } from '$lib/engines/CommentFileUploadEngine.svelte';
export { default as coment_ext_fileupload } from '$lib/engines/CommentFileUploadEngine.svelte';
export { default as UploadEngine } from '$lib/engines/UploadEngine.svelte';
export { default as ReactionEngine } from '$lib/engines/ReactionEngine.svelte';
export { default as ReadReceiptEngine } from '$lib/engines/ReadReceiptEngine.svelte';
export { default as SurveyServiceEngine } from '$lib/engines/SurveyServiceEngine.svelte';
export { default as SignatureEngine } from '$lib/engines/SignatureEngine.svelte';
export { default as AttendanceEngine } from '$lib/engines/AttendanceEngine.svelte';
export { default as VoteEngine } from '$lib/engines/VoteEngine.svelte';
export { default as ApprovalEngine } from '$lib/engines/ApprovalEngine.svelte';
export { default as RatingEngine } from '$lib/engines/RatingEngine.svelte';
export { default as ChecklistServiceEngine } from '$lib/engines/ChecklistServiceEngine.svelte';
export { default as BookmarkEngine } from '$lib/engines/BookmarkEngine.svelte';
export { default as SubscribeEngine } from '$lib/engines/SubscribeEngine.svelte';
export { default as ShareEngine } from '$lib/engines/ShareEngine.svelte';
export { default as ReportEngine } from '$lib/engines/ReportEngine.svelte';
