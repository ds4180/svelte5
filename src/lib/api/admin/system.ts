import { ADMIN_BASE_URL, adminRequest, buildQueryString } from './client';

// 🏛️ 통합 감사로그 및 시스템 관제 (Observability & Audit)
export const adminGetObservabilitySettings = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/observability/settings`);
export const adminUpdateObservabilitySettings = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/observability/settings`, 'PUT', data, { offline: false });
export const adminGetObservabilitySummary = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/observability/summary`);
export const adminGetAuditLogs = <T = any>(params: Record<string, any> = {}) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/observability/logs${buildQueryString(params)}`);
export const adminGetLiveSessions = <T = any>(includeHistory = false, limit?: number) => {
	const params: Record<string, any> = {};
	if (includeHistory) params.include_history = 'true';
	if (limit !== undefined && limit > 0) params.limit = limit;
	return adminRequest<T>(`${ADMIN_BASE_URL}/observability/sessions${buildQueryString(params)}`);
};
export const adminKickLiveSession = <T = any>(sessionId: number | string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/observability/sessions/kick/${encodeURIComponent(String(sessionId))}`,
		'POST'
	);
export const adminGetAuditLogsExportUrl = (params: Record<string, any> = {}): string =>
	`${ADMIN_BASE_URL}/observability/logs/export${buildQueryString(params)}`;
export const adminGetSystemLogDownloadUrl = (): string =>
	`${ADMIN_BASE_URL}/observability/system-logs/download`;

// ⚙️ 전사 환경설정 및 시스템 GC
export const adminGetConfigs = <T = any>() => adminRequest<T>(`${ADMIN_BASE_URL}/config`);
export const adminUpdateConfig = <T = any>(key: string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/config/${encodeURIComponent(key)}`, 'PUT', data);
export const adminUpdateConfigsBatch = <T = any>(configsDict: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/config/batch`, 'PUT', configsDict);
export const adminRunSystemGc = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/system/gc/run`, 'POST');

// 🤖 시스템 비동기 태스크 및 스케줄러
export const adminGetTasksSummary = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/summary`);
export const adminGetTaskSettings = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/settings`);
export const adminUpdateTaskSettings = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/settings`, 'PUT', data, { offline: false });
export const adminGetTaskTypes = <T = any>() => adminRequest<T>(`${ADMIN_BASE_URL}/tasks/types`);
export const adminGetTasks = <T = any>(params: Record<string, any> = {}) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks${buildQueryString(params)}`);
export const adminCreateTask = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks`, 'POST', data);
export const adminRetryTask = <T = any>(taskId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/${taskId}/retry`, 'POST');
export const adminUpdateTask = <T = any>(taskId: number | string, data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/${taskId}`, 'PUT', data);
export const adminCancelTask = <T = any>(taskId: number | string, hardDelete = false) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/tasks/${taskId}${hardDelete ? '?hard_delete=true' : ''}`, 'DELETE');
export const adminClearFailedTasks = <T = any>(targetStatus: string = 'FAILED') =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/tasks/failed/clear?target_status=${encodeURIComponent(targetStatus)}`,
		'DELETE'
	);

// 🗄️ 물리 백업 프린트 관리
export const adminGetBackupApps = <T = any>() => adminRequest<T>(`${ADMIN_BASE_URL}/backup/apps`);
export const adminFetchBackupPrintData = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/backup/print-data`, 'POST', data);
export const adminGetBackupPrintLogs = <T = any>(appId?: string) =>
	adminRequest<T>(
		`${ADMIN_BASE_URL}/backup/print-logs${appId ? `?app_id=${encodeURIComponent(appId)}` : ''}`
	);
export const adminSaveBackupPrintLog = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/backup/print-logs`, 'POST', data);
export const adminDeleteBackupPrintLog = <T = any>(logId: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/backup/print-logs/${logId}`, 'DELETE');

export async function adminDownloadBackupPrintXlsx(data: Record<string, any>): Promise<Blob> {
	const res = await fetch(`${ADMIN_BASE_URL}/backup/print-xlsx`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		credentials: 'include',
		body: JSON.stringify(data)
	});
	if (!res.ok) {
		const errText = await res.text().catch(() => '');
		throw new Error(errText || `엑셀 생성 실패 (HTTP ${res.status})`);
	}
	return res.blob();
}
