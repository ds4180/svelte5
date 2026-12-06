/**
 * ============================================================================
 * [전사 통합 관리자 API 배럴 (src/lib/api/admin.ts)]
 * ============================================================================
 * - 실제 API 구현은 도메인별 모듈(`src/lib/api/admin/*.ts`)로 분리되어 있습니다.
 */

export * from './admin/platform';
export * from './admin/users';
export * from './admin/comms';
export * from './admin/operations';
export * from './admin/system';
export * from './admin/media';

export {
	adminGetAllDayoffs,
	adminUpdateDayoffStatus,
	adminGetDayoffPolicy,
	adminUpdateDayoffPolicy,
	adminDeleteDayoffPolicyRow,
	adminUpdateDayoffDateOverride
} from './dayoff';

export { adminGetPages, adminCreatePage, adminUpdatePage, adminDeletePage } from './page';
