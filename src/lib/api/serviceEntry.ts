/**
 * ============================================================================
 * [통합 서비스 앱 원장 API 클라이언트 (src/lib/api/serviceEntry.ts)]
 * ============================================================================
 */
import { fastApi } from '$lib/api';

export interface ServiceEntryItem {
	id: number;
	user_id: number;
	username: string;
	real_name: string;
	display_name: string;
	value_str?: string | null;
	value_num?: number | null;
	payload?: Record<string, any>;
	created_at?: string | null;
	updated_at?: string | null;
}

export interface ServiceEntrySubmitBody {
	value_str?: string;
	value_num?: number;
	payload?: Record<string, any>;
}

export const getServiceEntry = <T = any>(serviceId: string, postId: number | string) =>
	fastApi<T>('GET', `/api/v1/service-entry/${encodeURIComponent(serviceId)}/${postId}`, {}, { offline: false });

export const upsertServiceEntry = <T = any>(
	serviceId: string,
	postId: number | string,
	body: ServiceEntrySubmitBody = {}
) =>
	fastApi<T>(
		'POST',
		`/api/v1/service-entry/${encodeURIComponent(serviceId)}/${postId}`,
		body,
		{ offline: false }
	);

export const deleteServiceEntry = <T = any>(serviceId: string, postId: number | string) =>
	fastApi<T>(
		'DELETE',
		`/api/v1/service-entry/${encodeURIComponent(serviceId)}/${postId}`,
		{},
		{ offline: false }
	);
