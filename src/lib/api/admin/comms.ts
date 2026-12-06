import { ADMIN_BASE_URL, adminRequest } from './client';

// 🔔 알림 관리
export const adminGetAlerts = <T = any>() => adminRequest<T>('/api/alert/list');
export const adminCreateAlert = <T = any>(data: Record<string, any>) =>
	adminRequest<T>('/api/alert/create', 'POST', data);
export const adminDeleteAlert = <T = any>(alertId: number | string) =>
	adminRequest<T>(`/api/alert/delete/${alertId}`, 'DELETE');
export const adminToggleAlert = <T = any>(alertId: number | string) =>
	adminRequest<T>(`/api/alert/toggle/${alertId}`, 'POST');
export const adminUpdateAlert = <T = any>(alertId: number | string, data: Record<string, any>) =>
	adminRequest<T>(`/api/alert/update/${alertId}`, 'PUT', data);
export const adminGetAlertAcknowledgements = <T = any>(alertId: number | string) =>
	adminRequest<T>(`/api/alert/${alertId}/acknowledgements`);
export const adminGetAlertSettings = <T = any>() => adminRequest<T>('/api/alert/settings');
export const adminUpdateAlertSettings = <T = any>(settings: Record<string, any>) =>
	adminRequest<T>('/api/alert/settings', 'PUT', { settings });

// 📱 웹 푸시 · 구독 · 큐 관리
export const adminGetPushSubscriptions = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/push/subscriptions`);
export const adminSendPush = <T = any>(data: Record<string, any>) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/push/send`, 'POST', data);
export const adminDeletePushSubscription = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/push/subscriptions/${id}`, 'DELETE');
export const adminTestPushSubscription = <T = any>(id: number | string) =>
	adminRequest<T>(`${ADMIN_BASE_URL}/push/subscriptions/${id}/test`, 'POST');
export const adminGetPushTasks = <T = any>(params?: { delivery_filter?: string; limit?: number }) => {
	const qs = new URLSearchParams();
	if (params?.delivery_filter && params.delivery_filter !== 'all') {
		qs.set('delivery_filter', params.delivery_filter);
	}
	if (params?.limit) qs.set('limit', String(params.limit));
	const suffix = qs.toString() ? `?${qs.toString()}` : '';
	return adminRequest<T>(`${ADMIN_BASE_URL}/push/tasks${suffix}`);
};
export const adminResendPushTask = <T = any>(
	taskId: number | string,
	scope: 'failed_only' | 'all' = 'failed_only'
) => adminRequest<T>(`${ADMIN_BASE_URL}/push/tasks/${taskId}/resend`, 'POST', { scope });
export const adminGetPushOptions = <T = any>() => adminRequest<T>('/api/push/options');
export const adminUpdatePushOptions = <T = any>(options: Record<string, boolean>) =>
	adminRequest<T>('/api/push/options', 'PUT', { options });
export const adminDeleteAllPushSubscriptions = <T = any>() =>
	adminRequest<T>(`${ADMIN_BASE_URL}/push/subscriptions`, 'DELETE');
